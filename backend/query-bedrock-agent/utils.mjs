import winston from 'winston';
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { QueryCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const config = {
  requestTimeout: 1000,
};

const dynamodb = new DynamoDBClient({
  region: "us-east-1",
  ...config,
});

const docClient = DynamoDBDocumentClient.from(dynamodb);

// Function to extract content within <image> tags
export function extractImageContent(input) {
  const imageRegex = /<image>(.*?)<\/image>/gs;
  const matches = [];
  let match;
  
  while ((match = imageRegex.exec(input)) !== null) {
      matches.push(match[1]); // Capture group 1 contains the content within the tags
  }
  
  return matches;
}

// Function to extract content outside <image> tags
export function extractNonImageContent(input) {
  // Split by <image>...</image> pattern and keep the parts outside
  return input.split(/<image>.*?<\/image>/gs);
}

//Format Date As Per IST
export function getFormattedDate() {    
    return new Date().toISOString().split('G')[0].split('.')[0]+"Z";
}

////Calculated Expiry Date
export function getExpiryDate(date,expiryDays) {    
  var currentDate = new Date(date).valueOf()
  return currentDate + expiryDays * 24 * 60 * 60
}

//The SessionId Can be probably taken from the FrontEnd SessionId
export function getUniqueSessionId(){
return Math.floor(100000 + Math.random() * 900000);
}

//For Every Question Within the Session Generate a Unique Q&A ID
export function getUniqueId(){
return Math.floor(100000 + Math.random() * 900000);
}

export function createLogger(){
      return winston.createLogger({
        level: "debug",
        transports: [
          new winston.transports.Console({
            format: winston.format.simple(),
          }),
        ],
      });
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


export async function  getSessionHistory(sessionid){   
  
  try {
  
    const command = new QueryCommand({
      TableName: "SessionHistory",
      KeyConditionExpression: "sessionid = :sessionid",
      ExpressionAttributeValues: {
        ':sessionid': sessionid,
      },
      ProjectionExpression: 'sessionid,question,answer,createdat',
      ConsistentRead: true,
    }); 

    const response = await docClient.send(command);

    return response;
   
    } catch (error) {
      console.error("Exception occurred:", error);
    }

}