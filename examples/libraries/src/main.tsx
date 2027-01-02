import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChartJsBars } from './chartjs-bars';
import { ChartJsLine } from './chartjs-line';
import { EChartsBars } from './echarts-bars';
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
      <button
        type="button" // Later, as an answer comes: a wrapper that draws its chart in an effect
        // has to be ready in time then too.
        onClick={() => setTimeout(() => setLoaded(!loaded), 50)}
      >
        {loaded ? 'Load again' : 'Finish loading'}
      </button>
      <div className="grid">
        <RevenueLine data={data} />
        <RevenueBars data={data} />
        <ChartJsLine data={data} />
        <ChartJsBars data={data} />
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
