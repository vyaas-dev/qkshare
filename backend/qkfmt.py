from datetime import datetime
from typing import Optional

"""
MetaFileFMT represents the metadata of a qkshare file.
File Path: string
File Size: int (bytes)
Expiry: datetime | None (None means archive / never expires)
is_archive: bool
"""
class MetaFileFMT:
    def __init__(
        self,
        file_path: str,
        file_size: int,
        expiry: Optional[datetime],
        is_archive: bool = False,
    ):
        self.file_path = file_path
        self.file_size = file_size
        self.expiry = expiry
        self.is_archive = is_archive
