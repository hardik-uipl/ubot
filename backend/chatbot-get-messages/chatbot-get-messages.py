import json
import boto3
from boto3.dynamodb.conditions import Key, Attr

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('messages')
conversations_table = dynamodb.Table('conversations')

def lambda_handler(event, context):
    try:
        body = json.loads(event.get("body", "{}"))
        user_id = str(body.get("user_id"))
        conversation_id = str(body.get("conversation_id"))

        print(user_id)
        print(conversation_id)

        if not user_id or not conversation_id:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "user_id and conversation_id are required"})
            }

        response = table.query(
            KeyConditionExpression=Key("user_id").eq(user_id),
            FilterExpression=Attr("isActive").eq("Y")
            
        )
        #FilterExpression=Attr("ConversationId").eq(conversation_id)
        
        all_items = response.get("Items", [])
        
        print(f"All items for user {user_id}: {all_items}")
        
        items = [item for item in all_items if str(item.get("ConversationId")).replace("Decimal(", "").replace(")", "") == str(conversation_id)]
        
        items.sort(key=lambda x: x.get("CreatedDate", ""))

        print(f"Filtered items: {items}")

        # # Update conversation title with first message
        # if items:
        #     first_message = min(items, key=lambda x: x.get("QuestionID", 0))
        #     print("First Message for conversation: ", first_message)
        #     conversations_table.update_item(
        #         Key={'user_id': user_id, 'conversation_id': conversation_id},
        #         UpdateExpression='SET Title = :title',
        #         ExpressionAttributeValues={':title': first_message.get('Question', '')[:100]}
        #     )

        messages = []
        for row in items:
            messages.append({
                "sentiment": row.get("sentiment", ""),
                "createdat": row.get("CreatedDate", ""),
                "questionid": str(row.get("QuestionID", "")),
                "question": row.get("Question", ""),
                "answer": row.get("Answer", ""),
                "imageurl": row.get("imageurl", ""),
                "userid": row.get("user_id", ""),
                "feedback": row.get("feedback", "")
            })

        output = [{
            "user_id": user_id,
            "conversationid": conversation_id,
            "messages": messages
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
