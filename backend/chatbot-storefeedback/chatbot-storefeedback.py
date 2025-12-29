import json
import boto3
from botocore.exceptions import ClientError
from botocore.config import Config
from boto3.dynamodb.conditions import Key, Attr
import logging

logger = logging.getLogger()
logger.setLevel("INFO")

#Method Used - https://aws.amazon.com/blogs/database/amazon-dynamodb-data-models-for-generative-ai-chatbots/

config = Config(read_timeout=1000)
dynamodb = boto3.resource('dynamodb', region_name='us-east-1', config=config)

def storeFeedback(tableName, user_id, conversation_id_question_id, feedback):

    table = dynamodb.Table(tableName)

    expression_attribute_values = {':feedback': feedback}
    expression_attribute_names = {'#feedback': 'feedback'}
    update_expression = 'SET #feedback = :feedback'

    response = table.update_item(
        Key={
            'user_id': user_id,
            'conversation_id_question_id': conversation_id_question_id
        },
        ExpressionAttributeValues=expression_attribute_values,
        ExpressionAttributeNames=expression_attribute_names,
        UpdateExpression=update_expression,
        ReturnValues="ALL_NEW",
        ReturnConsumedCapacity='TOTAL'
    )

    return response

def lambda_handler(event, context):

    logger.info("Received Event :: {}".format(event))

    tableName='messages'
    user_id = json.loads(event['body'])['user_id']
    conversation_id_question_id = json.loads(event['body'])['conversation_id_question_id']
    feedback = json.loads(event['body'])['feedback']

    try:

        logger.info("Store Feedback For User ID : {} and Conversation ID Question ID : {}".format(user_id,conversation_id_question_id))     
        
        response = storeFeedback(tableName,user_id,conversation_id_question_id,feedback)
        
        #logger.info(response)

        return {
            'statusCode': 200,
            'body': json.dumps("The {} Feedback has been recorded successfully for Workspace ID : {} and QuestionID : {}".format(feedback,user_id,conversation_id_question_id))
        }

    except ClientError as e:
        print(e.response['Error']['Message'])
        return {
            'statusCode': 500,
            'body': json.dumps("The {} Feedback store failed for Workspace ID : {} and QuestionID : {}".format(feedback,user_id,conversation_id_question_id))
        }

