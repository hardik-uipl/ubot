import json
import boto3
from botocore.exceptions import ClientError
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")

MESSAGES_TABLE = "messages"
CONVERSATIONS_TABLE = "conversation"

def lambda_handler(event, context):
    try:
        body = event.get("body")
        if isinstance(body, str):
            body = json.loads(body)

        user_id = body.get("user_id")
        conversation_id = body.get("conversation_id")

        if not user_id or not conversation_id:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Missing user_id or conversation_id in request body"})
            }

        messages_table = dynamodb.Table(MESSAGES_TABLE)
        conversations_table = dynamodb.Table(CONVERSATIONS_TABLE)

        # Update messages table - query all items with conversation_id prefix
        response = messages_table.query(
            KeyConditionExpression=Key("user_id").eq(user_id) & Key("conversation_id_question_id").begins_with(conversation_id)
        )
        
        # Update each item found
        for item in response.get("Items", []):
            messages_table.update_item(
                Key={"user_id": user_id, "conversation_id_question_id": item["conversation_id_question_id"]},
                UpdateExpression="SET isActive = :inactive",
                ExpressionAttributeValues={":inactive": "N"}
            )

        # Update conversations table
        conversations_table.update_item(
            Key={"user_id": user_id, "conversation_id": conversation_id},
            UpdateExpression="SET isActive = :inactive",
            ExpressionAttributeValues={":inactive": "N"}
        )

        return {
            "statusCode": 200,
            "body": json.dumps({
                "message": f"Updated both tables for user_id {user_id} and conversation_id {conversation_id} successfully."
            })
        }

    except ClientError as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": f"DynamoDB error: {e.response['Error']['Message']}"})
        }
    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
