import { BedrockAgentRuntimeClient, InvokeAgentCommand } from "@aws-sdk/client-bedrock-agent-runtime";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { getFormattedDate, getUniqueSessionId, getUniqueId, createLogger, sleep, extractImageContent } from './utils.mjs';

const config = {
    requestTimeout: 1000,
  };
  
const bedrockAgentRuntimeClient = new BedrockAgentRuntimeClient({
      region: "us-east-1",
      ...config,
    });
    
const bedrockRuntimeClient = new BedrockRuntimeClient({
      region: "us-east-1",
      ...config,
    });

export async function endSession(agentId,agentAliasId,sessionid,inputText){
    
    // Prepare the request
    const command = new InvokeAgentCommand({
        "agentId": agentId,
        "agentAliasId" :agentAliasId,
        "sessionId": sessionid,
        "inputText": inputText,
        "endSession": true
    });

    try {

    // Call the invokeAgent API
    const response = await bedrockAgentRuntimeClient.send(command);
    
    return response;

    } catch (error) {
        
        console.error("Error ending session:", error);

        return "Error ending session: " + error;

    }

}

/*
export async function invokeModelToDetermineDecrementCredits(inputText) {

    try {

    const prompt = inputText;

    const textDecoder = new TextDecoder("utf-8");

    const input = { // InvokeModelRequest
        body: JSON.stringify({
            prompt: `\n\nHuman:\n  ${inputText}\n\nAssistant:\n`
        }),
        contentType: "application/json",
        accept: "application/json",
        modelId: "arn:aws:bedrock:us-east-1:545009855495:inference-profile/us.deepseek.r1-v1:0"
      };

    const command = new InvokeModelCommand(input);

    const response = await bedrockRuntimeClient.send(command);

    const response_body = JSON.parse(textDecoder.decode(response.body));

    return response_body;

    }

    catch (error) {

        console.error("Exception occurred:", error);

        return {
            error: error.message,
            response: null,
            traces: null,
            summary: "Sorry Unable to Determine If Credits Need to be decremented"
        };

    }

}
*/

export async function invokeAgent(agentId, agentAliasId, id, sessionId, inputText, fileData, enableTrace = true, responseStream, enableStream=true, startDate) {
    /**
     * Invokes an Amazon Bedrock agent with optional debugging.
     *
     * @param {string} agentId - The unique identifier of the agent.
     * @param {string} agentAliasId - The alias of the agent.
     * @param {string} sessionId - The session ID for maintaining context.
     * @param {string} inputText - The prompt or query to send to the agent.
     * @param {boolean} enableTrace - Whether to enable trace mode for debugging.
     * @returns {object} Response object containing 'response', 'traces', and a summary.
     */
    try {
        console.log("Calling invokeBedrock Function")
        console.log("Invoking agent...");
        console.log(`Agent ID: ${agentId}, Alias ID: ${agentAliasId}, Session ID: ${sessionId}`);
        console.log(`Input Text: ${inputText}, Enable Trace: ${enableTrace}`);
        
        let command;

        if (fileData && fileData !== "null") {
            console.log("Invoking Document Check Agent...");
            
            const fileContent = Buffer.from(fileData, 'base64');
            
            command = new InvokeAgentCommand({
                agentId,
                agentAliasId,
                sessionId,
                inputText,
                sessionState: {
                    files: [
                        {
                            name: 'sample.pdf',
                            source: {
                                byteContent: {
                                    data: fileContent,
                                    mediaType: 'text/plain'
                                },
                                sourceType: 'BYTE_CONTENT'
                            },
                            useCase: 'CHAT'
                        }
                    ]
                },
                enableTrace: enableTrace,
                streamingConfigurations: {
                    streamFinalResponse: true
                }
            });
        } else {
            console.log("Invoking Normal Supervisor Agent...");
            
            command = new InvokeAgentCommand({
                agentId,
                agentAliasId,
                sessionId,
                inputText: inputText,
                enableTrace: enableTrace,
                streamingConfigurations: {
                  streamFinalResponse: true
                }
            });
        }

        // Prepare the request
        /*
        const command = new InvokeAgentCommand({
            agentId,
            agentAliasId,
            sessionId,
            inputText: inputText,
            enableTrace: enableTrace,
            streamingConfigurations: {
              streamFinalResponse: true
            }
        });
        */
        // Call the invokeAgent API
        const response = await bedrockAgentRuntimeClient.send(command);
        
        //console.log("Agent response:", response.completion);

        let completion = [];
        let traceData = [];
        var firstToken = null;
        let inputTokens = 0;
        let outputTokens = 0;

        // Iterate over the response stream
        for await (const event of response.completion) {
          
            var responseOutput = "";

            try {

                //console.log("Event:", JSON.stringify(event, null, 2));

                if (event.chunk) {
                    responseOutput = Buffer.from(event.chunk.bytes).toString()                      
                    completion.push(responseOutput); 
                } else if (event.trace) {
                    //console.log("Trace event:", JSON.stringify(event.trace, null, 2));
                    
                    // Check different possible locations for token usage
                    const trace = event.trace.trace;
                    if (trace?.orchestrationTrace?.modelInvocationOutput?.metadata?.usage) {
                        const usage = trace.orchestrationTrace.modelInvocationOutput.metadata.usage;
                        inputTokens += usage.inputTokens || 0;
                        outputTokens += usage.outputTokens || 0;
                        console.log(`Found token usage - Input: ${usage.inputTokens}, Output: ${usage.outputTokens}`);
                    }
                    traceData.push(event);
                } else {
                    traceData.push(event); // Collect non-chunk trace data
                }
            } catch (error) {
                console.error(`Error processing event: ${JSON.stringify(event)}. Exception: ${error}`);
            }
            

            /*
            if (event.usage) {
                const inputTokens = event.usage.inputTokens || 0;
                const outputTokens = event.usage.outputTokens || 0;
                
                console.log(`Token Usage - Input: ${inputTokens}, Output: ${outputTokens}`);
            }
            
            if(responseOutput == ""){
                responseOutput="Sorry Iam Unable To Answer Your Question At This Time";
            }
            
            
            var responseDict = {
              "response": responseOutput,
              "id": id,
              "responseTime" : getFormattedDate(new Date()),
              "sessionId": getUniqueSessionId
            }

            if(firstToken === null){

                console.log("This is the first token : " + responseDict);
                firstToken = new Date();

            }    

            responseStream.write(JSON.stringify(responseDict));

            await sleep(100);
            
        }
        */
            if(responseOutput !== ""){
                var responseDict = {
                "response": responseOutput,
                "id": id,
                "responseTime" : getFormattedDate(new Date()),
                "sessionId": getUniqueSessionId
                }

                if(firstToken === null){
                    console.log("This is the first token : " + responseDict);
                    firstToken = new Date();
                }    

                responseStream.write(JSON.stringify(responseDict));
            }
            await sleep(100);
        }

        await sleep(100);

        const completeResponse = completion.join('');

        // Send fallback message if no content was received
        if (completeResponse === "") {
            const fallbackDict = {
                "response": "Sorry Iam Unable To Answer Your Question At This Time",
                "id": id,
                "responseTime": getFormattedDate(new Date()),
                "sessionId": sessionId
            };
            responseStream.write(JSON.stringify(fallbackDict));
        }

        // Send token usage if found
        if (inputTokens > 0 || outputTokens > 0) {
            const tokenUsageDict = {
                "response": "",
                "id": id,
                "responseTime": getFormattedDate(new Date()),
                "sessionId": sessionId,
                "tokenUsage": {
                    "inputTokens": inputTokens,
                    "outputTokens": outputTokens,
                    "totalTokens": inputTokens + outputTokens
                }
            };
            responseStream.write(JSON.stringify(tokenUsageDict));
        }

        //Send A Additional Chunk If it was a Image URL in the Original Response
        if(completeResponse.includes("![image]")){

                // Extract Image & Non Image Components
                const imageContent = extractImageContent(completeResponse);

                console.log("Content within <image> tags:");
                console.log(imageContent);

                var responseDict = {
                    "response": "",
                    "id": id,
                    "responseTime" : getFormattedDate(new Date()),
                    "sessionId": sessionId,
                    "imageURL" :  imageContent.join("")   
                }

                console.log("Image Response Dict : " + JSON.stringify(responseDict));
                
                responseStream.write(JSON.stringify(responseDict));

        }

        await sleep(100);

        //Print the Time Taken For The End To End Q&A
        var responseDictTimeTaken = {
          "response": "\nTime To First Token : " + ((firstToken.getTime() - startDate.getTime())/1000) + " seconds",
          "id": id,
          "responseTime" : getFormattedDate(new Date()),
          "sessionId": sessionId
        }        

        responseStream.write(JSON.stringify(responseDictTimeTaken));

        responseStream.end();

        return completeResponse;

    } catch (error) {
        console.error("Exception occurred:", error);

        var errorResponseDict = {
            "response": "Sorry Iam Unable To Answer Your Question At This Time. This could be a temperorary error. Please Try Typing in The Question Again.",
            "id": id,
            "responseTime" : getFormattedDate(new Date()),
            "sessionId": sessionId                
          }
        
        responseStream.write(JSON.stringify(errorResponseDict));   
        responseStream.end();   

        return {
            error: error.message,
            response: null,
            traces: null,
            summary: "Error during invocation or summarization."
        };
    }
}