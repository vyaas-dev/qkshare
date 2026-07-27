from datetime import datetime

"""
MetaFileFMT represents the metadata of a qkshare file.
File Path: string
File Size: int (bytes)
Expiry: datetime
"""
class MetaFileFMT:
    def __init__(self, file_path: str, file_size: int, expiry: datetime):
        self.file_path = file_path
        self.file_size = file_size
        self.expiry = expiry