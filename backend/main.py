import os
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import List

from dotenv import load_dotenv

load_dotenv(".env.local")

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from qkfmt import MetaFileFMT
from qkconsts import DIR_STORAGE, MAX_STORAGE_SIZE, MAX_DOWNLOAD_BYTES_PER_SEC
from qkpwd import verify_pwd

qkfiles: List[MetaFileFMT] = []
avail_space: int = MAX_STORAGE_SIZE


def load_storage() -> int:
    global qkfiles, avail_space

    removed = 0

    if not os.path.exists(DIR_STORAGE):
        os.makedirs(DIR_STORAGE)
        qkfiles = []
        avail_space = MAX_STORAGE_SIZE
        return removed

    next_files: List[MetaFileFMT] = []
    used_space = 0
    now = datetime.now()

    for file in os.listdir(DIR_STORAGE):
        disk_path = os.path.join(DIR_STORAGE, file)
        if not os.path.isfile(disk_path):
            continue

        fsize = os.path.getsize(disk_path)
        fexpiry = datetime.fromtimestamp(os.path.getmtime(disk_path)) + timedelta(
            days=1
        )  # Default expiry is 1 day

        if fexpiry < now:
            os.remove(disk_path)
            removed += 1
            continue

        next_files.append(MetaFileFMT(file, fsize, fexpiry))
        used_space += fsize

    qkfiles = next_files
    avail_space = MAX_STORAGE_SIZE - used_space
    return removed


"""
Create directory "storage/" if it doesn't exist
Otherwise, query the directory and return the list of files
"""
load_storage()


def cleanup_expired_files() -> int:
    return load_storage()


async def cleanup_loop():
    while True:
        cleanup_expired_files()
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(cleanup_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(lifespan=lifespan)

DOWNLOAD_CHUNK_SIZE = 256 * 1024


def get_file_meta(filename: str) -> MetaFileFMT:
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name in {".", ".."}:
        raise HTTPException(status_code=404, detail="File not found")

    file_meta = next((f for f in qkfiles if f.file_path == safe_name), None)
    if file_meta is None or file_meta.expiry < datetime.now():
        raise HTTPException(status_code=404, detail="File not found")

    return file_meta


async def rate_limited_reader(disk_path: str):
    loop = asyncio.get_running_loop()
    with open(disk_path, "rb") as file_handle:
        while True:
            chunk = await loop.run_in_executor(
                None, file_handle.read, DOWNLOAD_CHUNK_SIZE
            )
            if not chunk:
                break
            yield chunk
            await asyncio.sleep(len(chunk) / MAX_DOWNLOAD_BYTES_PER_SEC)


class AuthQuery(BaseModel):
    password: str

"""
When queried with a valid password, return the list of files
"""
@app.post("/auth")
def auth(body: AuthQuery):
    if not verify_pwd(body.password):
        raise HTTPException(status_code=401, detail="Invalid password")

    return [
        {
            "file_path": f.file_path,
            "file_size": f.file_size,
            "expiry": f.expiry.isoformat(),
        }
        for f in qkfiles
    ]


"""
File upload endpoint
"""
@app.post("/upload")
async def upload(
    password: str = Form(...),
    file: UploadFile = File(...),
):
    global avail_space

    if not verify_pwd(password):
        raise HTTPException(status_code=401, detail="Invalid password")

    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    contents = await file.read()
    file_size = len(contents)

    if file_size > avail_space:
        raise HTTPException(status_code=413, detail="Not enough space")

    filename = os.path.basename(file.filename)
    disk_path = os.path.join(DIR_STORAGE, filename)

    existing = next((f for f in qkfiles if f.file_path == filename), None)
    if existing:
        avail_space += existing.file_size
        qkfiles.remove(existing)

    with open(disk_path, "wb") as f:
        f.write(contents)

    avail_space -= file_size
    qkfiles.append(
        MetaFileFMT(filename, file_size, datetime.now() + timedelta(days=1))
    )

    return {"message": "File uploaded successfully"}

"""
Remove a file from storage
"""
@app.delete("/remove")
async def remove(
    password: str = Form(...),
    file_path: str = Form(...),
):
    global avail_space
    if not verify_pwd(password):
        raise HTTPException(status_code=401, detail="Invalid password")
    if not file_path:
        raise HTTPException(status_code=400, detail="File path is required")
    disk_path = os.path.join(DIR_STORAGE, file_path)
    if not os.path.exists(disk_path):
        raise HTTPException(status_code=404, detail="File not found")
    file_meta = next((f for f in qkfiles if f.file_path == file_path), None)
    if file_meta is None:
        raise HTTPException(status_code=404, detail="File not found")

    os.remove(disk_path)
    avail_space += file_meta.file_size
    qkfiles.remove(file_meta)
    return {"message": "File removed successfully"}


"""
Public file metadata
"""
@app.get("/public/{filename}")
def public_file_info(filename: str):
    file_meta = get_file_meta(filename)
    return {
        "file_path": file_meta.file_path,
        "file_size": file_meta.file_size,
        "expiry": file_meta.expiry.isoformat(),
    }


"""
Public file download (rate limited to 100 Mbps)
"""
@app.get("/download/{filename}")
async def download_file(filename: str):
    file_meta = get_file_meta(filename)
    disk_path = os.path.join(DIR_STORAGE, file_meta.file_path)

    if not os.path.exists(disk_path):
        raise HTTPException(status_code=404, detail="File not found")

    return StreamingResponse(
        rate_limited_reader(disk_path),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{file_meta.file_path}"'
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
