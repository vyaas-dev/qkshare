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
    print("d3167897af1fad665a537eeee8a49cc85b6f0d8dd32d384de0043c758500a2e7")