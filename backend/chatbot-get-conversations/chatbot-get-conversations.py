import json
import boto3
from boto3.dynamodb.conditions import Key, Attr

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('conversation')

def lambda_handler(event, context):
    try:
        body = json.loads(event.get("body", "{}"))
        user_id = str(body.get("user_id"))

        print(user_id)

        if not user_id:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "user_id is required"})
            }

        response = table.query(
            KeyConditionExpression=Key("user_id").eq(user_id),
            FilterExpression=Attr("isActive").eq("Y")
        )
        
        print(response)

        items = response.get("Items")
        items.sort(key=lambda x: x.get("CreatedDate", ""))

        if not items:
            return {
                "statusCode": 404,
                "body": json.dumps({"error": "Item not found"})
            }
        
        conversations = []
        for row in items:
            conversations.append({
                "user_id": row.get("user_id", ""),
                "conversation_id": row.get("conversation_id", ""),
                "Title": str(row.get("Title", ""))
            })

        output = [{
            "conversations": conversations
        }]

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(output, default=str)
        }

    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
