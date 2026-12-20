"""Seed Ramesh-ji, who last checked in yesterday. Re-running resets him."""
from datetime import datetime, timedelta, timezone

import boto3

REGION, STACK = "ap-south-1", "angeethi-watch"
IST = timezone(timedelta(hours=5, minutes=30))

cfn = boto3.client("cloudformation", region_name=REGION)
outputs = {o["OutputKey"]: o["OutputValue"]
           for o in cfn.describe_stacks(StackName=STACK)["Stacks"][0]["Outputs"]}
table = boto3.resource("dynamodb", region_name=REGION).Table(outputs["EldersTableName"])

table.put_item(Item={
    "elder_id": "ramesh",
    "name": "Ramesh-ji",
    "last_checkin": (datetime.now(IST) - timedelta(days=1)).isoformat(),
    "missed_checkins": 0,
    "contacts": {
        "neighbour": {"id": "anil", "role": "neighbour", "consented": True},
        "coordinator": {"id": "meena", "role": "coordinator", "consented": True},
        "emergency": {"id": "dial-112", "role": "emergency", "consented": True},
    },
})
print("Seeded ramesh in", outputs["EldersTableName"])