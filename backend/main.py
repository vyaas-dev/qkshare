import os
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import List, Optional

from dotenv import load_dotenv

load_dotenv(".env.local")

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from qkfmt import MetaFileFMT
from qkconsts import DIR_STORAGE, DIR_ARCHIVE, MAX_STORAGE_SIZE, MAX_DOWNLOAD_BYTES_PER_SEC
from qkpwd import verify_pwd

qkfiles: List[MetaFileFMT] = []
avail_space: int = MAX_STORAGE_SIZE


def ensure_storage_dirs() -> None:
    os.makedirs(DIR_STORAGE, exist_ok=True)
    os.makedirs(DIR_ARCHIVE, exist_ok=True)


def disk_path_for(file_meta: MetaFileFMT) -> str:
    base = DIR_ARCHIVE if file_meta.is_archive else DIR_STORAGE
    return os.path.join(base, file_meta.file_path)


def file_to_dict(f: MetaFileFMT) -> dict:
    return {
        "file_path": f.file_path,
        "file_size": f.file_size,
        "expiry": f.expiry.isoformat() if f.expiry else None,
        "is_archive": f.is_archive,
    }


def load_storage() -> int:
    global qkfiles, avail_space

    removed = 0
    ensure_storage_dirs()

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

        next_files.append(MetaFileFMT(file, fsize, fexpiry, is_archive=False))
        used_space += fsize

    for file in os.listdir(DIR_ARCHIVE):
        disk_path = os.path.join(DIR_ARCHIVE, file)
        if not os.path.isfile(disk_path):
            continue

        fsize = os.path.getsize(disk_path)
        next_files.append(MetaFileFMT(file, fsize, None, is_archive=True))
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


def get_file_meta(filename: str, archive_only: bool = False) -> MetaFileFMT:
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name in {".", ".."}:
        raise HTTPException(status_code=404, detail="File not found")

    file_meta = next((f for f in qkfiles if f.file_path == safe_name), None)
    if file_meta is None:
        raise HTTPException(status_code=404, detail="File not found")

    if archive_only and not file_meta.is_archive:
        raise HTTPException(status_code=404, detail="File not found")

    if (
        not file_meta.is_archive
        and file_meta.expiry is not None
        and file_meta.expiry < datetime.now()
    ):
        raise HTTPException(status_code=404, detail="File not found")

    return file_meta


def remove_existing_by_name(filename: str) -> None:
    global avail_space

    existing = [f for f in qkfiles if f.file_path == filename]
    for file_meta in existing:
        path = disk_path_for(file_meta)
        if os.path.exists(path):
            os.remove(path)
        avail_space += file_meta.file_size
        qkfiles.remove(file_meta)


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

    return [file_to_dict(f) for f in qkfiles]


def parse_archive_flag(archive: Optional[str]) -> bool:
    if archive is None:
        return False
    return archive.strip().lower() in {"1", "true", "yes", "on"}


"""
File upload endpoint
"""
@app.post("/upload")
async def upload(
    password: str = Form(...),
    file: UploadFile = File(...),
    archive: Optional[str] = Form(None),
):
    global avail_space

    if not verify_pwd(password):
        raise HTTPException(status_code=401, detail="Invalid password")

    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    is_archive = parse_archive_flag(archive)
    contents = await file.read()
    file_size = len(contents)

    if file_size > avail_space:
        raise HTTPException(status_code=413, detail="Not enough space")

    filename = os.path.basename(file.filename)
    ensure_storage_dirs()
    remove_existing_by_name(filename)

    disk_path = os.path.join(DIR_ARCHIVE if is_archive else DIR_STORAGE, filename)

    with open(disk_path, "wb") as f:
        f.write(contents)

    avail_space -= file_size
    expiry = None if is_archive else datetime.now() + timedelta(days=1)
    qkfiles.append(MetaFileFMT(filename, file_size, expiry, is_archive=is_archive))

    return {"message": "File uploaded successfully", "is_archive": is_archive}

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

    safe_name = os.path.basename(file_path)
    file_meta = next((f for f in qkfiles if f.file_path == safe_name), None)
    if file_meta is None:
        raise HTTPException(status_code=404, detail="File not found")

    disk_path = disk_path_for(file_meta)
    if not os.path.exists(disk_path):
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
    return file_to_dict(file_meta)


"""
Public file download (rate limited to 100 Mbps)
"""
@app.get("/download/{filename}")
async def download_file(filename: str, archive: Optional[bool] = None):
    file_meta = get_file_meta(filename, archive_only=bool(archive))
    disk_path = disk_path_for(file_meta)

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
