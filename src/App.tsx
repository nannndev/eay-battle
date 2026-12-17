import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ArenaView } from './components/arena/ArenaView';
import { DebateView } from './components/debate/DebateView';
import { BenchmarkView } from './components/benchmark/BenchmarkView';
import { LeaderboardView } from './components/leaderboard/LeaderboardView';
import { HistoryView } from './components/history/HistoryView';
import { SettingsView } from './components/settings/SettingsView';
import { SkillsLibraryView } from './components/skills/SkillsLibraryView';

export function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/arena" replace />} />
        <Route path="/arena" element={<ArenaView />} />
        <Route path="/debate" element={<DebateView />} />
        <Route path="/benchmark" element={<BenchmarkView />} />
        <Route path="/skills" element={<SkillsLibraryView />} />
        <Route path="/leaderboard" element={<LeaderboardView />} />
        <Route path="/history" element={<HistoryView />} />
        <Route path="/settings" element={<SettingsView />} />
        <Route path="*" element={<Navigate to="/arena" replace />} />
      </Routes>
    </AppShell>
  );
}

export default App;
