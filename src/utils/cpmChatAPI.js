import axios from "axios";
import { CONFIG } from "../config";

class CPMChatAPI {
  constructor(baseUrl, clientId, clientSecret) {
    this.baseUrl = baseUrl;
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  async generateSignature(timestamp, requestBody) {
    const data = this.clientId + timestamp + requestBody;

    const encoder = new TextEncoder();
    const keyData = encoder.encode(this.clientSecret);
    const messageData = encoder.encode(data);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
    return Array.from(new Uint8Array(signature))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async getHeaders(requestBody) {
    const timestamp = Date.now().toString();
    const signature = await this.generateSignature(timestamp, requestBody);

    return {
      "Content-Type": "application/json",
      "X-Client-Id": this.clientId,
      "X-Timestamp": timestamp,
      "X-Signature": signature,
    };
  }

  async initChat(userId, userName, workspaceId = CONFIG.WORKSPACE_ID) {
    const requestBody = JSON.stringify({
      userId,
      userName,
      workspaceId,
    });
    const headers = await this.getHeaders(requestBody);

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/init`,
        { userId, userName, workspaceId },
        { headers }
      );
      return response.data;
    } catch (error) {
      throw new Error(
        `Init chat failed: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async sendMessage(
    userId,
    sessionId,
    query,
    workspaceId = CONFIG.WORKSPACE_ID,
    onChunk = null
  ) {
    const requestBody = JSON.stringify({
      userId,
      sessionId,
      query,
      workspaceId,
    });
    const headers = await this.getHeaders(requestBody);

    const streamingHeaders = {
      ...headers,
      Accept: "text/plain",
      "Cache-Control": "no-cache",
    };

    const response = await fetch(`${this.baseUrl}/chat/messages`, {
      method: "POST",
      headers: streamingHeaders,
      body: requestBody,
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage;
      let errorData = null;

      try {
        errorData = JSON.parse(errorText);
        errorMessage = errorData.message || `HTTP ${response.status}`;
      } catch {
        errorMessage = errorText || `HTTP ${response.status}`;
      }

      const error = new Error(`Send message failed: ${errorMessage}`);
      error.status = response.status;
      error.data = errorData;
      throw error;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullResponse = "";

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        fullResponse += chunk;

        if (onChunk) {
          onChunk(chunk, fullResponse);
        }
      }
    } finally {
      reader.releaseLock();
    }

    return { aiResponse: fullResponse };
  }

  async endSession(userId, sessionId, workspaceId = CONFIG.WORKSPACE_ID) {
    const requestBody = JSON.stringify({
      userId,
      sessionId,
      workspaceId,
    });
    const headers = await this.getHeaders(requestBody);

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/end-session`,
        { userId, sessionId, workspaceId },
        { headers }
      );
      return response.data;
    } catch (error) {
      throw new Error(
        `End session failed: ${error.response?.data?.message || error.message}`
      );
    }
  }
}

export default CPMChatAPI;
