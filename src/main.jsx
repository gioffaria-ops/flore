import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const SENSOR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
const SERVO_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const ANGULO_ABERTA = 90;

function App() {
  const [status, setStatus] = useState('desconectado');
  const [temperature, setTemperature] = useState('--');
  const [humidity, setHumidity] = useState('--');
  const [isOpen, setIsOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [warning, setWarning] = useState('');
  const deviceRef = useRef(null);
  const servoRef = useRef(null);

  useEffect(() => {
    if (!navigator.bluetooth) {
      setWarning('Este navegador não suporta Web Bluetooth. Use o Google Chrome no Android e abra a página por um endereço https://.');
    }
  }, []);

  const onDisconnected = () => {
    servoRef.current = null;
    setConnected(false);
    setStatus('desconectado');
  };

  const connect = async () => {
    try {
      setStatus('procurando...');
      setWarning('');
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ name: 'Flor' }, { services: [SERVICE_UUID] }],
        optionalServices: [SERVICE_UUID]
      });
      deviceRef.current = device;
      device.addEventListener('gattserverdisconnected', onDisconnected);

      setStatus('conectando...');
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(SERVICE_UUID);

      const sensorCharacteristic = await service.getCharacteristic(SENSOR_UUID);
      const handleSensor = (event) => {
        const text = new TextDecoder().decode(event.target.value);
        if (text === 'erro') {
          setStatus('conectado (erro ao ler o sensor)');
          return;
        }
        const [temp, humidityValue] = text.split(';');
        setTemperature(temp);
        setHumidity(humidityValue);
      };
      sensorCharacteristic.addEventListener('characteristicvaluechanged', handleSensor);
      await sensorCharacteristic.startNotifications();

      const initialSensor = new TextDecoder().decode(await sensorCharacteristic.readValue());
      handleSensor({ target: { value: new TextEncoder().encode(initialSensor) } });

      servoRef.current = await service.getCharacteristic(SERVO_UUID);
      const initialAngle = parseInt(new TextDecoder().decode(await servoRef.current.readValue()), 10);
      if (!Number.isNaN(initialAngle)) setIsOpen(initialAngle === ANGULO_ABERTA);

      setStatus(`conectado a ${device.name || 'Flor'}`);
      setConnected(true);
    } catch (error) {
      setStatus('desconectado');
      setWarning(`Erro: ${error.message}`);
    }
  };

  const toggleConnection = () => {
    if (deviceRef.current?.gatt?.connected) deviceRef.current.gatt.disconnect();
    else connect();
  };

  const sendAngle = async (angle) => {
    if (!servoRef.current) return;
    try {
      await servoRef.current.writeValue(new TextEncoder().encode(String(angle)));
      setIsOpen(angle === ANGULO_ABERTA);
      setWarning('');
    } catch (error) {
      setWarning(`Erro ao enviar comando: ${error.message}`);
    }
  };

  return (
    <main className="app">
      <img className="logo" src="/Floralis.png" alt="Floralis" />
      <h1>Controle da Flor</h1>
      <div className="status">Status: <b>{status}</b></div>

      <section className="card connection-card">
        <button onClick={toggleConnection} disabled={!navigator.bluetooth}>
          {connected ? 'Desconectar' : 'Conectar via Bluetooth'}
        </button>
      </section>

      <section className="card">
        <h2>Temperatura</h2>
        <div className="leituras">
          <div>
            <div className="valor">{temperature}<small> °C</small></div>
            <div className="rotulo">Temperatura</div>
          </div>
          <div>
            <div className="valor">{humidity}<small> %</small></div>
            <div className="rotulo">Umidade</div>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Flor</h2>
        <div className="botoes">
          <button className="verde" disabled={!connected} onClick={() => sendAngle(ANGULO_ABERTA)}>Abrir flor</button>
          <button className="contorno" disabled={!connected} onClick={() => sendAngle(0)}>Fechar flor</button>
        </div>
        <div className={`estado ${isOpen ? 'aberta' : ''}`}>
          <i />
          <span>Flor: {isOpen ? 'aberta (LED aceso)' : 'fechada (LED apagado)'}</span>
        </div>
      </section>

      {warning && <p className="aviso">{warning}</p>}
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
