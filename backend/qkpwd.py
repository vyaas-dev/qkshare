import os
import hashlib

PWD_HASH = os.getenv("pwd_hash")

"""
SHA-256 hash
"""
def hash_sha256(pwd: str) -> str:
    return hashlib.sha256(pwd.encode()).hexdigest()

def verify_pwd(pwd: str, hash: str = PWD_HASH) -> bool:
    return hash_sha256(pwd) == hash

if __name__ == "__main__":
    print(hash_sha256("awebpasswordvb"))