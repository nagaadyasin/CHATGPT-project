import React, { useState, useRef, useEffect } from "react";

/* Sidebar now manages conversation list + New chat action.
   Conversations persist to localStorage so data survives refresh.
*/

const Sidebar = ({ conversations, activeId, onSelect, onNew }) => (
  <aside className="w-64 bg-gray-50 border-r border-gray-200 p-4 box-border flex flex-col gap-3 h-screen">
    <div className="flex items-center gap-2">
      <div className="h-9 w-9 rounded-lg bg-black flex items-center justify-center text-white font-bold">
        G
      </div>
      <div className="font-semibold">ChatGPT</div>
    </div>

    <button
      onClick={onNew}
      className="mt-2 py-2 px-3 rounded-lg border border-gray-200 bg-white text-left cursor-pointer"
    >
      + New chat
    </button>

    <div className="mt-3 text-gray-500 text-sm">History</div>

    <div className="flex flex-col gap-1 overflow-y-auto">
      {conversations.length === 0 && (
        <div className="text-gray-400 text-sm">No chats yet</div>
      )}
      {conversations.map((conv) => (
        <button
          key={conv.id}
          onClick={() => onSelect(conv.id)}
          className={`text-left py-2 px-2 rounded-lg border-none cursor-pointer ${
            conv.id === activeId ? "bg-blue-50" : "bg-transparent"
          }`}
        >
          <div className="text-sm font-semibold">
            {conv.title || "New chat"}
          </div>
          <div className="text-xs text-gray-600 mt-1">
            {conv.messages.length
              ? conv.messages[conv.messages.length - 1].content.slice(0, 40)
              : "Start a conversation"}
          </div>
        </button>
      ))}
    </div>

    <div className="flex-1" />
    <div className="text-sm text-gray-500">Made with ♥</div>
  </aside>
);

const App = () => {
  const STORAGE_KEY = "chat_conversations_v1";
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const listRef = useRef(null);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setConversations(parsed);
        if (parsed.length) setActiveId(parsed[0].id);
      } else {
        // create a default conversation
        createNewConversation();
      }
    } catch (e) {
      console.error("Failed to read conversations:", e);
      createNewConversation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist whenever conversations change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch (e) {
      console.error("Failed to save conversations:", e);
    }
  }, [conversations]);

  // Auto-scroll on messages update
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [conversations, activeId]);

  function createId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  const createNewConversation = () => {
    const id = createId();
    const newConv = { id, title: "New chat", messages: [] };
    setConversations((prev) => [newConv, ...prev]);
    setActiveId(id);
  };

  const selectConversation = (id) => {
    setActiveId(id);
  };

  const updateActiveMessages = (updater) => {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === activeId
          ? { ...conv, messages: updater(conv.messages) }
          : conv
      )
    );
  };

  const send = async (text) => {
    if (!text.trim() || !activeId) return;
    const userMessage = {
      id: createId(),
      role: "user",
      name: "You",
      content: text,
    };
    updateActiveMessages((msgs) => [...msgs, userMessage]);
    setInput("");
    try {
      setIsStreaming(true);
      const res = await fetch("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      const botMessage = {
        id: createId(),
        role: "assistant",
        name: "ChatGPT",
        content: data.reply,
      };
      updateActiveMessages((msgs) => [...msgs, botMessage]);
      // optionally use first user message as title
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeId && conv.title === "New chat"
            ? { ...conv, title: text.slice(0, 60) }
            : conv
        )
      );
    } catch (err) {
      console.error(err);
      updateActiveMessages((msgs) => [
        ...msgs,
        {
          id: createId(),
          role: "system",
          name: "System",
          content: "Error: message failed",
        },
      ]);
    } finally {
      setIsStreaming(false);
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId) || {
    messages: [],
  };

  return (
    <div className="flex h-screen font-sans">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={selectConversation}
        onNew={createNewConversation}
      />

      <main className="flex-1 flex flex-col">
        <header className="h-16 flex items-center px-5 border-b bg-white font-semibold">
          <div className="text-lg">{activeConv.title || "New chat"}</div>
          <div className="ml-auto text-sm text-gray-500">GPT</div>
        </header>

        <section ref={listRef} className="flex-1 overflow-auto p-7 bg-white">
          {activeConv.messages.length === 0 && (
            <div className="text-gray-600 text-center mt-20">
              <div className="text-xl mb-2">Welcome to your Chat</div>
              <div>Ask anything — sample: "Explain closures in JavaScript"</div>
            </div>
          )}

          <div className="flex flex-col gap-3 mt-3">
            {activeConv.messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div className="text-xs text-gray-500 mb-1">{m.name}</div>
                <div
                  className={`rounded-2xl px-4 py-3 max-w-[75%] ${
                    m.role === "user"
                      ? "bg-blue-500 text-white self-end"
                      : "bg-gray-100 text-gray-900 self-start"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>
        </section>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="p-5 border-t bg-gray-50 flex justify-center"
        >
          <div className="w-8/12 flex items-center gap-2 bg-white rounded-full px-4 py-2 shadow-sm">
            <button
              type="button"
              onClick={createNewConversation}
              className="h-9 w-9 rounded-md bg-transparent border-0 text-lg cursor-pointer"
            >
              ＋
            </button>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Send a message..."
              rows={1}
              className="flex-1 resize-none outline-none border-0 text-base px-2 py-1"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />

            <button
              type="button"
              onClick={() => {
                /* mic placeholder */
              }}
              className="h-9 w-9 rounded-md bg-transparent border-0 text-lg cursor-pointer"
            >
              🎤
            </button>

            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              className="ml-1 bg-blue-500 text-white rounded-md px-3 py-2 disabled:opacity-60"
            >
              {isStreaming ? "…" : "Send"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default App;
