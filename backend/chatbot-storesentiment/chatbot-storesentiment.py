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

def storeSentiment(tableName, user_id, conversation_id_question_id, sentiment):

    table = dynamodb.Table(tableName)

    expression_attribute_values = {':sentiment': sentiment}
    expression_attribute_names = {'#sentiment': 'sentiment'}
    update_expression = 'SET #sentiment = :sentiment'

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
    sentiment = json.loads(event['body'])['sentiment']

    try:

        logger.info("Store Sentiment For Workspace ID : {} and QuestionID : {}".format(user_id,conversation_id_question_id))     
        
        response = storeSentiment(tableName,user_id,conversation_id_question_id,sentiment)
        
        logger.info(response)

        return {
            'statusCode': 200,
            'body': json.dumps("The {} Sentiment has been recorded successfully for Workspace ID : {} and QuestionID : {}".format(sentiment,user_id,conversation_id_question_id))
        }

    except ClientError as e:
        print(e.response['Error']['Message'])
        return {
            'statusCode': 500,
            'body': json.dumps("The {} Sentiment store failed for Workspace ID : {} and QuestionID : {}".format(sentiment,workspaceid,questionid))
        }

