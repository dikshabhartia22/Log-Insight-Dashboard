import { Navbar } from '@/components/Navbar';
import { DashboardPage } from '@/pages/DashboardPage';

export default function App() {
  return (
    <div className="min-h-screen bg-bg-primary text-white">
      <Navbar />
      <main>
        <DashboardPage />
      </main>
    </div>
  );
}
