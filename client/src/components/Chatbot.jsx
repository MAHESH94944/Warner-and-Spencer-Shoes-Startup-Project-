import React, { useState } from "react";
import styled from "styled-components";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useLazyQuery } from "@apollo/client";
import { GET_PRODUCTS_PAGINATION } from "../graphql/Queries/productQueries";
import {
  addSize,
  addBrand,
  addPrice,
  addColor,
  clearFilters,
} from "../features/filterSlice";
import parseQuery from "../utils/chatbotParser";

const Chatbot = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      from: "bot",
      text: 'Hi — ask me e.g. "show me white sneakers under ₹3000"',
    },
  ]);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [fetchProducts, { loading, data }] = useLazyQuery(
    GET_PRODUCTS_PAGINATION,
    { fetchPolicy: "network-only" }
  );

  const pushMessage = (m) => setMessages((s) => [...s, m]);

  const handleSend = async () => {
    if (!input.trim()) return;
    // push user message
    pushMessage({ from: "user", text: input });

    const isGreeting = (txt) => {
      return /^(hi|hello|hey|how are you|howdy|what's up|yo)\b/i.test(
        txt.trim()
      );
    };

    // simple local greeting handling for quick conversational feel
    if (isGreeting(input)) {
      pushMessage({
        from: "bot",
        text: 'Hi — how can I help you today? You can ask me to find products (e.g. "white sneakers under ₹3000").',
      });
      setInput("");
      return;
    }

    pushMessage({ from: "bot", text: "Thinking..." });

    // Try server-assisted AI parsing first
    let serverResp = null;
    try {
      const headers = { "Content-Type": "application/json" };
      if (process.env.REACT_APP_CHAT_KEY)
        headers["x-chat-key"] = process.env.REACT_APP_CHAT_KEY;
      const r = await fetch("/api/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({ message: input }),
      });
      serverResp = await r.json();
    } catch (err) {
      console.warn("AI parse request failed", err);
    }

    // Determine filters and conversational reply
    let parsed = null;
    let reply = null;
    if (serverResp && serverResp.success) {
      parsed = serverResp.filters || null;
      reply = serverResp.reply || null;
    }

    // If model provided a conversational reply, show it first (makes the bot feel generative)
    if (reply) {
      pushMessage({ from: "bot", text: reply });
    }

    // Check whether we have filters from the server
    const hasServerFilters =
      parsed &&
      (parsed.size ||
        parsed.color ||
        parsed.brand ||
        (Array.isArray(parsed.price) && parsed.price.length > 0));

    // If server gave no filters, try the local parser
    if (!hasServerFilters) {
      parsed = parseQuery(input);
    }

    // If still no filters at all, and we already showed a reply, stop here (conversational response is enough)
    const hasAnyFilters =
      parsed &&
      (parsed.size ||
        parsed.color ||
        parsed.brand ||
        (Array.isArray(parsed.price) && parsed.price.length > 0));
    if (!hasAnyFilters) {
      if (reply) {
        setInput("");
        return;
      }

      // otherwise give helpful guidance
      pushMessage({
        from: "bot",
        text: "I can help you search products — try: 'white sneakers under ₹3000' or ask me about brands or sizes.",
      });
      setInput("");
      return;
    }

    // clear old filters then apply new and search
    dispatch(clearFilters());
    if (parsed.size) dispatch(addSize(parsed.size));
    if (parsed.brand) dispatch(addBrand(parsed.brand));
    if (parsed.color) dispatch(addColor(parsed.color));
    if (parsed.price && parsed.price.length > 0)
      dispatch(addPrice(parsed.price));

    pushMessage({ from: "bot", text: "Searching products..." });

    try {
      const variables = {
        page: 1,
        productsFiltersInput: {
          size: parsed.size || null,
          color: parsed.color || null,
          brand: parsed.brand || null,
          price: parsed.price || [],
          sort: null,
        },
      };
      const res = await fetchProducts({ variables });
      const products = res?.data?.getProductsPagination?.products || [];
      if (products.length < 1) {
        pushMessage({
          from: "bot",
          text: "Sorry, I couldn't find matching shoes.",
        });
      } else {
        // show preview items in chat
        const preview = products
          .slice(0, 6)
          .map((p) => ({ title: p.title, image: p.image, price: p.price }));
        pushMessage({
          from: "bot",
          text: `Found ${products.length} product(s). Opening shop with filters...`,
          items: preview,
        });
        setTimeout(() => navigate("/shop"), 400);
      }
    } catch (err) {
      pushMessage({
        from: "bot",
        text: "Sorry, something went wrong. Try again.",
      });
      console.error("Chatbot error", err);
    }

    setInput("");
  };

  return (
    <>
      {open && (
        <Widget>
          <Header>Search Assistant</Header>
          <Messages>
            {messages.map((m, i) =>
              m.items ? (
                <ItemsMessage key={i}>
                  {m.items.map((it, idx) => (
                    <Item key={idx} onClick={() => navigate(`/shop`)}>
                      <Thumb src={it.image} alt={it.title} />
                      <ItemTitle>{it.title}</ItemTitle>
                      <ItemPrice>₹{it.price}</ItemPrice>
                    </Item>
                  ))}
                </ItemsMessage>
              ) : (
                <Message key={i} from={m.from}>
                  {m.text}
                </Message>
              )
            )}
          </Messages>
          <InputRow>
            <Input
              placeholder='Type a request e.g. "white sneakers under ₹3000"'
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSend();
              }}
            />
            <SendBtn onClick={handleSend}>Send</SendBtn>
          </InputRow>
        </Widget>
      )}

      <Bubble onClick={() => setOpen((s) => !s)} title="Open chat">
        💬
      </Bubble>
    </>
  );
};

export default Chatbot;

const Bubble = styled.button`
  position: fixed;
  right: 20px;
  bottom: 20px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #111;
  color: #fff;
  border: none;
  font-size: 24px;
  cursor: pointer;
  z-index: 9999;
`;

const Widget = styled.div`
  position: fixed;
  right: 20px;
  bottom: 90px;
  width: 320px;
  max-height: 480px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
  display: flex;
  flex-direction: column;
  z-index: 9999;
`;

const Header = styled.div`
  padding: 12px;
  font-weight: 700;
  border-bottom: 1px solid #eee;
`;

const Messages = styled.div`
  padding: 12px;
  overflow: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Message = styled.div`
  align-self: ${(p) => (p.from === "user" ? "flex-end" : "flex-start")};
  background: ${(p) => (p.from === "user" ? "#111" : "#f1f1f1")};
  color: ${(p) => (p.from === "user" ? "#fff" : "#111")};
  padding: 8px 10px;
  border-radius: 6px;
  max-width: 85%;
`;

const InputRow = styled.div`
  display: flex;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid #eee;
`;

const Input = styled.input`
  flex: 1;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid #ddd;
`;

const SendBtn = styled.button`
  background: #111;
  color: #fff;
  border: none;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
`;

const ItemsMessage = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const Item = styled.div`
  width: 140px;
  border: 1px solid #eee;
  padding: 6px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Thumb = styled.img`
  width: 100%;
  height: 90px;
  object-fit: contain;
`;

const ItemTitle = styled.div`
  font-size: 12px;
  margin-top: 6px;
  text-align: center;
`;

const ItemPrice = styled.div`
  font-weight: 700;
  margin-top: 4px;
`;
