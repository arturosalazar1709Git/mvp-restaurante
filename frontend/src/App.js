/*import { useState } from "react";*/
import { useEffect, useRef, useState } from "react";
import "./App.css";

function App() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [fechaSeleccionada, setFechaSeleccionada] = useState("");
  const seleccionarPlato = (nombrePlato) => {
    enviarMensajeConTexto(nombrePlato);
  };
  // =========================
  // TTS (Web Speech API)
  // =========================
  const [autoVoz, setAutoVoz] = useState(true); // toggle (puedes dejarlo true por defecto)
  const vocesRef = useRef([]);
  const vozSeleccionadaRef = useRef(null);


  const [mensajes, setMensajes] = useState([
    {
      autor: "bot",
      texto: "Hola 👋 Soy el asistente del restaurante. ¿Deseas reservar una mesa o ver el menú?"
    }
  ]);

  const extraerDato = (texto, regex) => {
    const match = texto.match(regex);
    return match ? match[1] : "";
  };

  useEffect(() => {
    const cargarVoces = () => {
      const voces = window.speechSynthesis?.getVoices?.() || [];
      vocesRef.current = voces;

      // Prioriza español (Perú si existe), si no cualquier español
      const vozEsPe = voces.find((v) => (v.lang || "").toLowerCase() === "es-pe");
      const vozEs = voces.find((v) => (v.lang || "").toLowerCase().startsWith("es"));

      vozSeleccionadaRef.current = vozEsPe || vozEs || null;
    };

    // Algunos navegadores cargan voces async
    cargarVoces();
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = cargarVoces;
    }

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

 
  const enviarMensaje = async () => {
    if (!input.trim()) return;

    const nuevoMensaje = { autor: "user", texto: input };
    setMensajes((prev) => [...prev, nuevoMensaje]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("http://127.0.0.1:5000/query_custom", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-ID": "demo-session"
        },
        body: JSON.stringify({ pregunta: input })
      });

      const data = await res.json();
      console.log("nuevo mensaje data.intencion:", data.intencion);

      /*if (data.intencion === "ver_menu") {*/
      if (data.tipo === "menu" && Array.isArray(data.items)) {
          const textoBot = data.texto || data.mensaje || data.respuesta || "";
          setMensajes((prev) => [
            ...prev,
            {            
              autor: "bot",
              tipo: "menu",             
              texto: textoBot,
              items: data.items
            }   
          ]);       
          // 🔊 Lee SOLO el texto de ayuda del menú (no items)
          hablar(textoBot);
        } else {
            const textoBot = data.texto || data.respuesta || "";
            setMensajes((prev) => [
              ...prev,
             {
                autor: "bot",                
                texto: textoBot 
              }

            ]);
            hablar(textoBot);
        }
    } 
    catch (error) {
      setMensajes((prev) => [
        ...prev,
        { autor: "bot", texto: "❌ Error al conectar con el servidor." }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const enviarTextoDirecto = (texto) => {
    setInput("");
    enviarMensajeConTexto(texto);
  };

  const enviarMensajeConTexto = async (texto) => {
    const nuevoMensaje = { autor: "user", texto };
    setMensajes((prev) => [...prev, nuevoMensaje]);
    setLoading(true);

    try {
      const res = await fetch("http://127.0.0.1:5000/query_custom", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-ID": "demo-session"
        },
        body: JSON.stringify({ pregunta: texto })
      });

    const data = await res.json();
    
    /*if (data.intencion === "ver_menu") {*/
    if (data.tipo === "menu" && Array.isArray(data.items)) {
      const textoBot = data.texto || data.mensaje || "";
      setMensajes((prev) => [
        ...prev,
      {
        autor: "bot",
        tipo: "menu",        
        texto: textoBot,
        items: data.items
      }
    ]);
      hablar(textoBot);
    } else {
        const textoBot = data.texto || data.respuesta || "";
        setMensajes((prev) => [
        ...prev,
        { autor: "bot", 
          texto: textoBot
        }
      ]);
       hablar(textoBot);
    }

    } catch (error) {
        setMensajes((prev) => [
      ...prev,
      { autor: "bot", texto: "❌ Error al conectar con el servidor." }
    ]);

    }
      finally {
    setLoading(false);
  }
  };

  const detenerVoz = () => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
  };

  const hablar = (texto) => {
    if (!autoVoz) return;
    if (!window.speechSynthesis) return;
    if (!texto || typeof texto !== "string") return;

    const limpio = limpiarParaVoz(texto);

    if (!limpio) return;

    // Corta cualquier voz anterior para que no se encime
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(limpio);
    utter.lang = "es-PE"; // fallback
    if (vozSeleccionadaRef.current) utter.voice = vozSeleccionadaRef.current;

    // Ajustes suaves (opcionales)
    utter.rate = 1;
    utter.pitch = 1;

    window.speechSynthesis.speak(utter);
  };

  const limpiarParaVoz = (texto) => {
  if (!texto || typeof texto !== "string") return "";

  let t = texto;

  // 1) Quitar emojis (rango amplio)
  t = t.replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu,
    ""
  );

  // 2) Quitar viñetas/flechitas decorativas comunes
  t = t.replace(/[👉✅❌⚠️⏹️🔊🎙️📋🍽️⏰]/g, "");

  // 3) Quitar markdown básico que se “lee raro”
  t = t.replace(/\*\*(.*?)\*\*/g, "$1"); // **negrita**
  t = t.replace(/\*(.*?)\*/g, "$1");     // *cursiva*
  t = t.replace(/`([^`]+)`/g, "$1");     // `code`

   // 4) Moneda: S/ 5.00 -> 5 soles ; S/ 12.50 -> 12 soles con 50 céntimos
  t = t.replace(/S\/\s?(\d+)(?:\.(\d{1,2}))?/g, (_, entero, decimal) => {
    const soles = parseInt(entero, 10);
    const centimos = decimal ? parseInt(decimal, 10) : 0;

    const palabraSol = soles === 1 ? "sol" : "soles";

    if (centimos > 0) {
      const palabraCent = centimos === 1 ? "céntimo" : "céntimos";
      return `${soles} ${palabraSol} con ${centimos} ${palabraCent}`;
    }

    return `${soles} ${palabraSol}`;
  });

  // 4) Normalizar espacios
  t = t.replace(/\s+/g, " ").trim();

  return t;
  };


  return (
  <div className="app-background">
    <div className="chat-container">
      <div className="chat-box">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px",
            borderBottom: "1px solid #ddd",
            fontWeight: "bold"
          }}
        >
          <span>🍽️ Chatbot Restaurante (MVP)</span>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <label style={{ fontSize: "12px", display: "flex", gap: "5px", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={autoVoz}
                onChange={(e) => setAutoVoz(e.target.checked)}
              />
              Voz
            </label>

            <button
              onClick={detenerVoz}
              style={{
                fontSize: "12px",
                cursor: "pointer",
                padding: "3px 6px"
              }}
            >
              ⏹️
            </button>
          </div>
        </div>


        <div className="chat-body">
          {mensajes.map((m, i) => (
          <div key={i}>

            {m.tipo === "menu" ? (
              <>
                {/* MENÚ (imagenes) */}
                <div className="menu-card">
                  {Array.isArray(m.items) &&
                    m.items.map((p, idx) => (
                      <div
                        key={`${p.nombre}-${idx}`}
                        className="menu-item clickable"
                        onClick={() => seleccionarPlato(p.nombre)}
                      >
                        <img
                          src={`http://127.0.0.1:5000${p.imagen || "/images/default.jpg"}`}
                          alt={p.nombre}
                        />

                        <div className="menu-info">
                          <div className="menu-nombre">{p.nombre}</div>
                          <div className="menu-precio">S/ {p.precio.toFixed(2)}</div>
                        </div>
                      </div>
                    ))}
                </div>

                {/* TEXTO DE AYUDA (debajo del menú) */}
                {m.texto && (
                  <div
                    className="mensaje bot"
                    style={{ marginTop: "10px", whiteSpace: "pre-line" }}
                  >
                    {m.texto}
                  </div>
                )}
              </>
            ) : (           
            <>
            {m.autor === "bot" &&
               typeof m.texto === "string" &&
               /Reserva registrada:/i.test(m.texto) ? (
                <div className="reserva-card">
                  <h4>📋 Resumen de la reserva</h4>
                    <p>
                    <strong>👥 Personas:</strong>{" "}
                    {extraerDato(m.texto, /Personas:\s*(\d+)/i)}
                  </p>
                  <p>
                    <strong>📅 Fecha:</strong>{" "}
                    {extraerDato(m.texto, /Fecha:\s*([\d-]+)/i)}
                  </p>
                  <p>
                    <strong>⏰ Hora:</strong>{" "}
                    {extraerDato(m.texto, /Hora:\s*([^\n]+)/i)}
                  </p>


                  <p className="confirmacion">¿Deseas confirmar la reserva?</p>
                </div>
            ) : (
                <div className={`mensaje ${m.autor === "user" ? "user" : "bot"}`}
                style={{ whiteSpace: "pre-line" }}
                >
                  {m.texto}
                </div>
            )}
             
            
            {/* 👇 BOTONES 1 / 2 */}
            {m.autor === "bot" &&
              typeof m.texto === "string" &&
              m.texto.includes("¿Deseas reservar una mesa") && (
              <div className="quick-actions">
                <button onClick={() => enviarTextoDirecto("quiero reservar una mesa")}>
                  1️⃣ Reservar mesa
                </button>
                <button onClick={() => enviarTextoDirecto("menu")}>
                  2️⃣ Ver menú
                </button>
                <button onClick={() => enviarTextoDirecto("recomiéndame un plato")}>
                     💡 Sugerencias (IA)
                </button>
              </div>
            )}

            {m.autor === "bot" &&
              typeof m.texto === "string" &&
             /fecha.*reserva|para qué fecha/i.test(m.texto) && (
              <div className="date-picker">
                <input
                  type="date"
                  value={fechaSeleccionada}
                  onChange={(e) => setFechaSeleccionada(e.target.value)}
                />
                <button
                  onClick={() => {
                    enviarTextoDirecto(fechaSeleccionada);
                    setFechaSeleccionada("");
                  }}
                  disabled={!fechaSeleccionada}
                >
                  Confirmar fecha
                </button>
              </div>
            )}
            </>
            )}
          </div>
          ))}
          {loading && <div className="typing">Escribiendo...</div>}
        </div>

        <div className="chat-footer">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && enviarMensaje()}
            placeholder="Escribe tu mensaje..."
          />
          <button onClick={enviarMensaje}>Enviar</button>
        </div>
      </div>
    </div>
  </div>
  );

}

export default App;
