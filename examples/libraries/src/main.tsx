import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChartJsLine, EChartsBars } from './canvas-charts';
import { invoices } from './invoices';
import { months } from './months';
import { RevenueBars } from './recharts-bars';
import { RevenueLine } from './recharts-line';
import './styles.css';
import { InvoiceTable } from './tanstack-table';

function App() {
  const [loaded, setLoaded] = useState(false);
  const data = loaded ? months : undefined;
  return (
    <main>
      <h1>Dotquilt with chart and table libraries</h1>
      <button type="button" onClick={() => setLoaded(!loaded)}>
        {loaded ? 'Load again' : 'Finish loading'}
      </button>
      <div className="grid">
        <RevenueLine data={data} />
        <RevenueBars data={data} />
        <ChartJsLine data={data} />
        <EChartsBars data={data} />
        <InvoiceTable data={loaded ? invoices : undefined} />
      </div>
    </main>
  );
}

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
