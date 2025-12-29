import {invokeAgent, endSession} from "./invokeBedrock.mjs";
import { getSessionHistory, getFormattedDate, getUniqueSessionId, getUniqueId, createLogger, sleep } from './utils.mjs';
import { writeToDynamoDBMessagesTable, writeToDynamoDBConversationsTable, updateConversationTitles } from './writeChatToDynamoDB.mjs';

const role = "Human";
const enable_trace = true;

const logger = createLogger();

export const handler = awslambda.streamifyResponse(async(event, responseStream, _context) => {

  try {

      const startDate = new Date();

      const questionId = getUniqueId();

      console.log(questionId)

      const messageId = getUniqueId();

      const user_id = 123;

      const workspaceid = 456;

      console.log("Received Event:", event);   

      var securityToken = event.headers["x-custom-header"]; 
      
      //const agentId = 'POSKWWNWKQ'
      //const agentAliasId = 'Z1IGDRTZH3'

      const agentId = 'OTJOWA77M7'
      const agentAliasId = 'JNPJ4QOECZ'

      //const agentId = 'GLMWHA7INY'
      //const agentAliasId = 'GEOLHEOFA3'

      //const agentId = 'YS2VJPUBJ8'
      //const agentAliasId = 'TH9NLE9F9L'

      const id = getUniqueId();
      
      const body = JSON.parse(event.body);
      var enhancedQuery = body.query;
      console.log("Received Query : ", enhancedQuery);

      var fileData = body.filedata;

      let conversationId = body.conversationId;
      console.log("Conversation ID:", conversationId);

      // Check if conversationId is null, undefined, or empty
      if (!conversationId || conversationId.trim() === '') {
        conversationId = getUniqueId(); // Generate a new one
      }

      // sessionId should always be same as conversationId
      const sessionId = conversationId;

      console.log("Conversation ID:", conversationId);
      console.log("Session ID:", sessionId);

      
      const conversationId_questionId = conversationId + '_' + questionId;

      console.log(conversationId_questionId);


      logger.info(`AgentId: ${agentId}, AgentAliasId: ${agentAliasId}, SessionId: ${sessionId}, QuestionID: ${id}, Human: ${role}`);
      
      // Send metadata FIRST
    const metaChunk = JSON.stringify({
      meta: {
        user_id: user_id,
        conversationId: conversationId,
        questionId: questionId

      }
    }) + "\n";
    
    responseStream.write(metaChunk, "utf8");

      console.log(`Invoking agent with input: '${enhancedQuery}'`);

      
      const response = await invokeAgent(agentId, agentAliasId, id, sessionId, enhancedQuery, fileData, enable_trace, responseStream, true, startDate);

      console.log("The Response Is : " + response);

      const finalAnswer = response

      const imageURL = "";
      const chatbotTrace = "";
      const wasSuccess = "true";
      const feedback = "";
      const sentiment = "";

      const writeResponseMessagesTable = await writeToDynamoDBMessagesTable(
        user_id.toString(),                                      
        conversationId_questionId.toString(),         
        conversationId,                               
        workspaceid,                                  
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
      );

      const writeResponseConversationsTable = await writeToDynamoDBConversationsTable(
        user_id.toString(),                                      
        conversationId.toString(),         
        workspaceid                              
      );
      
      await sleep(100);

      const updateTitleConversationsTable = await updateConversationTitles(user_id.toString(),                                      
      conversationId.toString());

      console.log("Data saved in Dynamo DB")

  } catch (error) {
      console.error("Exception invoking Bedrock Agent:", error);

      return {
          statusCode: 500,
          body: JSON.stringify('Exception invoking Bedrock Agent!')
      };
  }
});