import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import PromptPlayground from "./components/NumberDetection";

function App() {
  return (
    <Router>
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<PromptPlayground />} />
        </Routes>
      </ErrorBoundary>
    </Router>
  );
}

export default App;
