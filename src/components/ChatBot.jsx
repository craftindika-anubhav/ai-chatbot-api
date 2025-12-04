import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import CPMChatAPI from "../utils/cpmChatAPI";
import { CONFIG } from "../config";

const ChatBot = () => {
  const [messages, setMessages] = useState([]);
  const [currentMessage, setCurrentMessage] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [error, setError] = useState("");
  const [config, setConfig] = useState({
    userId: CONFIG.DEFAULT_USER_ID,
    userName: CONFIG.DEFAULT_USER_NAME,
    workspaceId: CONFIG.WORKSPACE_ID,
  });

  const messagesEndRef = useRef(null);
  const chatAPI = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Auto-scroll when streaming messages update
  useEffect(() => {
    const streamingMessage = messages.find((msg) => msg.isStreaming);
    if (streamingMessage) {
      scrollToBottom();
    }
  }, [messages]);

  useEffect(() => {
    // Initialize API with constants from config
    chatAPI.current = new CPMChatAPI(
      CONFIG.API_BASE_URL,
      CONFIG.CLIENT_ID,
      CONFIG.CLIENT_SECRET
    );
  }, []);

  const startChat = async () => {
    if (!config.userId || !config.userName || !config.workspaceId) {
      setError("Please fill in User ID, User Name, and Workspace ID");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await chatAPI.current.initChat(
        config.userId,
        config.userName,
        config.workspaceId
      );

      setSessionId(response.sessionId);
      setIsSessionActive(true);

      // Set existing messages if any
      const formattedMessages = response.messages.map((msg) => ({
        ...msg,
        timestamp: new Date(msg.timestamp),
      }));
      setMessages(formattedMessages);

      if (response.isNewSession) {
        // Add welcome message for new sessions
        setMessages((prev) => [
          ...prev,
          {
            sender: "ai",
            text: CONFIG.WELCOME_MESSAGE,
            timestamp: new Date(),
          },
        ]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!currentMessage.trim() || !sessionId) return;

    if (currentMessage.length > CONFIG.MAX_MESSAGE_LENGTH) {
      setError(
        `Message must be ${CONFIG.MAX_MESSAGE_LENGTH} characters or less`
      );
      return;
    }

    const userMessage = {
      sender: "user",
      text: currentMessage,
      timestamp: new Date(),
    };

    const messageToSend = currentMessage;
    setMessages((prev) => [...prev, userMessage]);
    setCurrentMessage("");
    setIsLoading(true);
    setError("");

    // Add an initial empty AI message that will be updated as chunks arrive
    const aiMessageId = Date.now(); // Use timestamp as unique ID
    const initialAiMessage = {
      id: aiMessageId,
      sender: "ai",
      text: "",
      timestamp: new Date(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, initialAiMessage]);

    try {
      await chatAPI.current.sendMessage(
        config.userId,
        sessionId,
        messageToSend,
        config.workspaceId,
        (chunk, fullResponse) => {
          // Update the AI message with the new chunk
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === aiMessageId
                ? { ...msg, text: fullResponse, isStreaming: true }
                : msg
            )
          );
        }
      );

      // Mark streaming as complete
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId ? { ...msg, isStreaming: false } : msg
        )
      );
    } catch (err) {
      // Handle different types of errors
      let errorMessage = err.message;

      if (err.status === 429 && err.data?.rateLimit) {
        // Rate limiting error with specific information
        errorMessage = err.data.message;
        setError(`Rate Limited: ${errorMessage}`);
      } else if (err.status === 410 && err.data?.code === "SESSION_EXPIRED") {
        // Session expired
        errorMessage = err.data.message;
        setError(`Session Expired: ${errorMessage}`);
        setIsSessionActive(false);
        setSessionId(null);
      } else {
        setError(err.message);
      }

      // Remove the streaming AI message and add error message
      setMessages((prev) => {
        const withoutStreamingMsg = prev.filter(
          (msg) => msg.id !== aiMessageId
        );
        return [
          ...withoutStreamingMsg,
          {
            sender: "system",
            text: `Error: ${errorMessage}`,
            timestamp: new Date(),
          },
        ];
      });
    } finally {
      setIsLoading(false);
    }
  };

  const endChat = async () => {
    if (!sessionId) return;

    setIsLoading(true);
    setError("");

    try {
      await chatAPI.current.endSession(
        config.userId,
        sessionId,
        config.workspaceId
      );

      setIsSessionActive(false);
      setSessionId(null);

      // Add session ended message
      setMessages((prev) => [
        ...prev,
        {
          sender: "system",
          text: CONFIG.SESSION_END_MESSAGE,
          timestamp: new Date(),
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError("");
  };

  const formatTime = (timestamp) => {
    return timestamp.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Parse and format AI response text
  const formatMessageText = (text) => {
    if (!text) return "";

    // Clean up the text - remove excessive whitespace while preserving intentional line breaks
    let cleaned = text.trim();

    // Remove multiple consecutive blank lines (keep max 2 line breaks)
    cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

    // Handle common streaming artifacts - remove control characters
    // eslint-disable-next-line no-control-regex
    cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");

    return cleaned;
  };

  return (
    <div className="w-full max-w-7xl flex gap-4" style={{ height: "90vh" }}>
      {/* Chat Section - Left Side */}
      <div className="flex-1 bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-800">
            {CONFIG.CHAT_TITLE}
          </h2>
          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                isSessionActive
                  ? "bg-green-100 text-green-800"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {isSessionActive ? "Session Active" : "No Active Session"}
            </span>
            {sessionId && (
              <span className="text-sm text-gray-500 font-mono">
                Session: {sessionId}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message, index) => (
            <div
              key={message.id || index}
              className={`flex ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-5 py-4 shadow-md ${
                  message.sender === "user"
                    ? "bg-linear-to-r from-indigo-600 to-purple-600 text-white"
                    : message.sender === "ai"
                    ? "bg-white border border-gray-200 text-gray-800"
                    : "bg-yellow-50 text-yellow-800 border border-yellow-200"
                }`}
              >
                <div className="wrap-break-word">
                  {message.sender === "ai" ? (
                    <>
                      <div className="prose prose-sm max-w-none prose-headings:font-bold prose-headings:text-gray-900 prose-p:text-gray-700 prose-p:leading-relaxed prose-a:text-indigo-600 prose-a:no-underline hover:prose-a:underline prose-strong:text-gray-900 prose-strong:font-semibold prose-code:bg-gray-100 prose-code:text-indigo-600 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:before:content-[''] prose-code:after:content-[''] prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-ul:list-disc prose-ol:list-decimal prose-li:text-gray-700 prose-blockquote:border-l-indigo-500 prose-blockquote:bg-indigo-50 prose-blockquote:italic">
                        <ReactMarkdown>
                          {formatMessageText(message.text)}
                        </ReactMarkdown>
                      </div>
                      {message.isStreaming && (
                        <span className="inline-block animate-pulse ml-1 text-indigo-600">
                          ▋
                        </span>
                      )}
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap font-medium">
                      {formatMessageText(message.text)}
                    </div>
                  )}
                </div>
                <div
                  className={`flex items-center gap-2 text-xs mt-3 pt-2 border-t ${
                    message.sender === "user"
                      ? "text-white/70 border-white/20"
                      : "text-gray-400 border-gray-200"
                  }`}
                >
                  <span className="font-medium">
                    {message.sender === "user" ? "You" : "AI Assistant"}
                  </span>
                  <span>•</span>
                  <span>{formatTime(message.timestamp)}</span>
                </div>
              </div>
            </div>
          ))}
          {isLoading && !messages.some((msg) => msg.isStreaming) && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-2xl px-4 py-3">
                <div className="flex space-x-2">
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "0ms" }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  ></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {isSessionActive && (
          <div className="p-4 bg-white border-t border-gray-200">
            <div className="flex gap-3 mb-2">
              <textarea
                value={currentMessage}
                onChange={(e) => setCurrentMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={`Type your message here... (max ${CONFIG.MAX_MESSAGE_LENGTH} characters)`}
                disabled={isLoading}
                maxLength={CONFIG.MAX_MESSAGE_LENGTH}
                className="flex-1 px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 resize-none disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
                rows="2"
              />
              <button
                onClick={sendMessage}
                disabled={isLoading || !currentMessage.trim()}
                className="px-12 py-2 bg-linear-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
              >
                Send
              </button>
            </div>
            <div className="text-sm text-gray-500 text-right">
              {currentMessage.length}/{CONFIG.MAX_MESSAGE_LENGTH} characters
            </div>
          </div>
        )}
      </div>

      {/* User Configuration Section - Right Side */}
      <div className="w-80 bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
          <h2 className="text-2xl font-bold mb-4">User Configuration</h2>
          <div className="space-y-3">
            <div className="flex flex-col">
              <label className="text-sm font-semibold mb-1">User ID:</label>
              <input
                type="text"
                value={config.userId}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, userId: e.target.value }))
                }
                placeholder="Enter user ID (e.g., user123)"
                className="px-3 py-2 rounded-lg border-2 border-white/30 bg-white/20 text-white placeholder-white/60 focus:outline-none focus:border-white focus:bg-white/30 transition-all"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-semibold mb-1">User Name:</label>
              <input
                type="text"
                value={config.userName}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, userName: e.target.value }))
                }
                placeholder="Enter user display name"
                className="px-3 py-2 rounded-lg border-2 border-white/30 bg-white/20 text-white placeholder-white/60 focus:outline-none focus:border-white focus:bg-white/30 transition-all"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-semibold mb-1">
                Workspace ID:
              </label>
              <input
                type="text"
                value={config.workspaceId}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    workspaceId: e.target.value,
                  }))
                }
                placeholder="Enter workspace ID"
                className="px-3 py-2 rounded-lg border-2 border-white/30 bg-white/20 text-white placeholder-white/60 focus:outline-none focus:border-white focus:bg-white/30 transition-all"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 m-4 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="p-4 bg-gray-50 border-t border-gray-200">
          {!isSessionActive ? (
            <button
              onClick={startChat}
              disabled={isLoading}
              className="w-full bg-linear-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              {isLoading ? "Starting..." : "Start Chat"}
            </button>
          ) : (
            <div className="space-y-3">
              <button
                onClick={endChat}
                disabled={isLoading}
                className="w-full bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
              >
                {isLoading ? "Ending..." : "End Chat"}
              </button>
              <button
                onClick={clearChat}
                className="w-full bg-gray-500 hover:bg-gray-600 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg"
              >
                Clear Messages
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatBot;
