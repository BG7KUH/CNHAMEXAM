import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { PracticeLandingPage } from './pages/PracticeLandingPage';
import { PracticePage } from './pages/PracticePage';
import { ExamLandingPage } from './pages/ExamLandingPage';
import { ExamPage } from './pages/ExamPage';
import { ReviewPage } from './pages/ReviewPage';
import { ReviewStudyPage } from './pages/ReviewStudyPage';
import { ProfilePage } from './pages/ProfilePage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/practice" element={<PracticeLandingPage />} />
          <Route path="/practice/:bank" element={<PracticePage />} />
          <Route path="/exam" element={<ExamLandingPage />} />
          <Route path="/exam/:bank" element={<ExamPage />} />
          <Route path="/review" element={<ReviewPage />} />
          <Route path="/review/study/:kind" element={<ReviewStudyPage />} />
          <Route path="/me" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
