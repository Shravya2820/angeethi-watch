"""DynamoDB table handles. boto3 imported lazily so unit tests run without AWS."""
import os


def _table(env_var: str):
    import boto3
    return boto3.resource("dynamodb").Table(os.environ[env_var])


def elders():
    return _table("ELDERS_TABLE")


def escalations():
    return _table("ESCALATIONS_TABLE")