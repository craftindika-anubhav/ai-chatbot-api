import { useState } from "react";
import { CONFIG } from "../config";

const InfoTooltip = ({ text }) => {
  return (
    <div className="relative inline-block ml-2 group">
      <button
        type="button"
        className="w-5 h-5 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 text-xs font-bold flex items-center justify-center"
      >
        i
      </button>
      <div className="hidden group-hover:block absolute w-64 p-2 mt-1 text-xs text-white bg-gray-800 rounded-lg shadow-lg left-0 top-full">
        {text}
      </div>
    </div>
  );
};

const PromptPlayground = () => {
  const [clientId, setClientId] = useState("94f3119d7200247acdf42d0a");
  const [clientSecret, setClientSecret] = useState(
    "feb5809315b0b5c71db18a3587e7ce4c07fbd4b8668146fdab8292af5e2f079e"
  );
  const [systemPrompt, setSystemPrompt] = useState("");
  const [prompt, setPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.1);
  const [maxTokens, setMaxTokens] = useState(1000);
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const sendPrompt = async () => {
    if (!prompt.trim()) {
      setError("Please enter a prompt");
      return;
    }

    setIsLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/public/prompt`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId,
          clientSecret,
          prompt,
          systemPrompt,
          temperature: parseFloat(temperature),
          maxTokens: parseInt(maxTokens, 10),
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl">
        <div className="bg-linear-to-r from-blue-600 to-indigo-600 p-6 rounded-t-2xl">
          <h1 className="text-2xl font-bold text-white text-center">
            Prompt Playground
          </h1>
          <p className="text-blue-100 text-center mt-2">
            Test prompts with the AI API
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Client ID and Client Secret */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                Client ID:
                <InfoTooltip text="Your unique client identifier used for API authentication." />
              </label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="Enter client ID..."
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                Client Secret:
                <InfoTooltip text="Your secret key for API authentication. Keep this confidential." />
              </label>
              <input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="Enter client secret..."
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* System Prompt */}
          <div>
            <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
              System Prompt:
              <InfoTooltip text="Instructions that define the AI's behavior and context. This is sent before the main prompt to set the tone and constraints for the response." />
            </label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Optional system prompt..."
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              rows={2}
            />
          </div>

          {/* Prompt */}
          <div>
            <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
              Prompt:
              <InfoTooltip text="The main input text or question you want the AI to process and respond to." />
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Enter your prompt..."
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              rows={3}
            />
          </div>

          {/* Temperature and Max Tokens */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                Temperature: {temperature}
                <InfoTooltip text="Controls randomness in the response. Lower values (closer to 0) make output more focused and deterministic. Higher values (closer to 1) make output more creative and varied." />
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0</span>
                <span>1</span>
              </div>
            </div>
            <div>
              <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                Max Tokens:
                <InfoTooltip text="The maximum number of tokens (roughly words/subwords) the AI can generate in its response. Higher values allow longer responses but may increase response time." />
              </label>
              <input
                type="number"
                min="1"
                max="4096"
                value={maxTokens}
                onChange={(e) => setMaxTokens(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            onClick={sendPrompt}
            disabled={isLoading}
            className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <svg
                  className="animate-spin h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Sending...
              </span>
            ) : (
              "Send Prompt"
            )}
          </button>

          {/* Error Display */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 font-medium">Error</p>
              <p className="text-red-500 text-sm mt-1">{error}</p>
            </div>
          )}

          {/* Result Display */}
          {result && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-700 font-medium mb-2">AI Response:</p>
              <div className="bg-white p-3 rounded border border-green-100">
                <pre className="whitespace-pre-wrap text-gray-700 text-sm">
                  {typeof result === "object"
                    ? JSON.stringify(result, null, 2)
                    : result}
                </pre>
              </div>
            </div>
          )}

          {/* API Info */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 font-medium mb-2">
              API Endpoint:
            </p>
            <code className="text-xs bg-gray-200 px-2 py-1 rounded">
              POST {CONFIG.API_BASE_URL}/public/prompt
            </code>
            <p className="text-sm text-gray-600 font-medium mt-3 mb-2">
              Request Body:
            </p>
            <pre className="text-xs bg-gray-200 p-2 rounded overflow-x-auto">
              {JSON.stringify(
                {
                  clientId,
                  clientSecret,
                  prompt,
                  systemPrompt,
                  temperature: parseFloat(temperature),
                  maxTokens: parseInt(maxTokens, 10),
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PromptPlayground;
