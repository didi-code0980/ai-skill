"""Cloudflare R2 (S3-compatible) helpers.

All static media (avatars, document PDFs) lives in R2. Store the object KEY in the DB;
serve via the public/CDN base URL (or a presigned GET for private objects). No local disk.
The boto3 client is created lazily so importing this module never requires R2 creds
(keeps tests/migrations offline-friendly).
"""
from functools import lru_cache

import boto3

from app.core.config import settings


@lru_cache(maxsize=1)
def _client():
    return boto3.client(
        "s3",
        endpoint_url=settings.r2_endpoint_url,
        aws_access_key_id=settings.r2_access_key_id,
        aws_secret_access_key=settings.r2_secret_access_key,
        region_name="auto",
    )


def put_object(key: str, data: bytes, content_type: str) -> str:
    _client().put_object(Bucket=settings.r2_bucket, Key=key, Body=data, ContentType=content_type)
    return key


def get_object_bytes(key: str) -> bytes:
    return _client().get_object(Bucket=settings.r2_bucket, Key=key)["Body"].read()


def delete_object(key: str) -> None:
    _client().delete_object(Bucket=settings.r2_bucket, Key=key)


def public_url(key: str) -> str:
    return f"{settings.r2_public_base_url.rstrip('/')}/{key}"
