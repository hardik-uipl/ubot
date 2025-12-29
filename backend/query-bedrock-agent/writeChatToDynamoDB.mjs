import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { PutCommand, DynamoDBDocumentClient, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { getFormattedDate, getExpiryDate } from './utils.mjs';


const config = {
    requestTimeout: 1000,
  };

const dynamodb = new DynamoDBClient({
    region: "us-east-1",
    ...config,
  });

const docClient = DynamoDBDocumentClient.from(dynamodb);

export async function writeTempSessionToDynamoDB(
  sessionid,
  createdat,
  question,
  answer
  ){   
  
  try {

    const createdat_timestamp = getFormattedDate();

    //Calculate 5 Minutes Of Expiry For a Chat Session
    var t = new Date();
    t.setSeconds(t.getSeconds() + 300);
    const expiresat = Math.round(t.valueOf()/1000);

    const command = new PutCommand({
        Item: {
            "sessionid" : sessionid,
            "createdat": createdat_timestamp,
            "question": question,
            "answer": answer,                 
            "expiresat" : expiresat
        }, 
        ReturnConsumedCapacity: "TOTAL", 
        TableName: "SessionHistory"
      });
   const response = await docClient.send(command);
   return response;
   
    } catch (error) {
      console.error("Exception occurred:", error);
    }
  }

export async function writeToDynamoDBMessagesTable(
  user_id,                                      
  conversationId_questionId,         
  conversationId,                               
  workspaceId,                                  
  messageId,                                    
  role,                                         
  enhancedQuery,                                        
  questionId,                                
  finalAnswer,                                  
  imageURL,                                    
  chatbotTrace,                                 
  wasSuccess,                                   
  feedback,                                     
  sentiment
  ){   
  
  try {

    const createdat_timestamp = getFormattedDate();
    var expiresat = getExpiryDate(createdat_timestamp,5);
    const isActive = "Y"

    console.log("Expired At :::", expiresat);

    const command = new PutCommand({
      Item: {
        "user_id": user_id,                                       
        "conversation_id_question_id": conversationId_questionId,  
        "ConversationId": conversationId,
        "WorkspaceID": workspaceId,
        "MessageID": messageId,
        "Role": role,
        "Question": enhancedQuery,
        "QuestionID": questionId,
        "Answer": finalAnswer,
        "imageurl": imageURL,
        "ChatbotTrace": chatbotTrace,
        "wasSuccess": wasSuccess,
        "feedback": feedback,
        "sentiment": sentiment,
        "CreatedDate": createdat_timestamp,
        "ModifiedDate": createdat_timestamp,
        "ExpiresAt": expiresat,
        "isActive": isActive
      },
      ReturnConsumedCapacity: "TOTAL",
      TableName: "messages"
    });
   const response = await docClient.send(command);
   return response;
    } catch (error) {
      console.error("Exception occurred:", error);
    }
  }

  export async function writeToDynamoDBConversationsTable(
    user_id,
    conversationId,                               
    workspaceId
    ){   
    
    try {
  
      const createdat_timestamp = getFormattedDate();
      var expiresat = getExpiryDate(createdat_timestamp,5);
      const isActive = "Y"
      
      console.log("Expired At :::", expiresat);
  
      const command = new PutCommand({
        Item: {
          "user_id": user_id,                                       
          "conversation_id": conversationId,  
          "Title": "",
          "WorkspaceID": workspaceId,
          "CreatedDate": createdat_timestamp,
          "ModifiedDate": createdat_timestamp,
          "ExpiresAt": expiresat,
          "isActive": isActive
        },
        ReturnConsumedCapacity: "TOTAL",
        TableName: "conversation"
      });
     const response = await docClient.send(command);
     return response;
      } catch (error) {
        console.error("Exception occurred:", error);
      }
    }
    
  export async function updateConversationTitles(user_id, conversationId) {
    try {
      let allItems = [];
      let lastEvaluatedKey = null;
      
      do {
        const queryParams = {
          TableName: "messages",
          KeyConditionExpression: "user_id = :uid",
          ExpressionAttributeValues: {
            ":uid": user_id
          },
          ScanIndexForward: true
        };
        
        if (lastEvaluatedKey) {
          queryParams.ExclusiveStartKey = lastEvaluatedKey;
        }
        
        const messages = await docClient.send(new QueryCommand(queryParams));
        allItems = allItems.concat(messages.Items || []);
        lastEvaluatedKey = messages.LastEvaluatedKey;
      } while (lastEvaluatedKey);
      
      // Filter by ConversationId in code
      const filteredItems = allItems.filter(item => item.ConversationId == conversationId);
      
      console.log(`Querying for user_id: ${user_id}, conversationId: ${conversationId}`);
      console.log("All messages:", filteredItems);
      
      if (filteredItems && filteredItems.length > 0) {
        filteredItems.sort((a, b) => new Date(a.CreatedDate) - new Date(b.CreatedDate));
        const firstMessage = filteredItems[0];
        
        console.log("First message:", firstMessage);
        
        await docClient.send(new UpdateCommand({
          Key: { "user_id": user_id, "conversation_id": conversationId.toString() },
          UpdateExpression: "SET Title = :title",
          ExpressionAttributeValues: { ":title": (firstMessage.Question || "").substring(0, 100) },
          TableName: "conversation"
        }));
      }
    } catch (error) {
      console.error("Error updating conversation titles:", error);
    }
  }