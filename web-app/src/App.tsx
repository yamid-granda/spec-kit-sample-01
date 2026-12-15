import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { NotFoundPage } from './pages/NotFoundPage';
import { TodoDeletePage } from './pages/TodoDeletePage';
import { TodoEditPage } from './pages/TodoEditPage';
import { TodoListPage } from './pages/TodoListPage';
import { TodoViewPage } from './pages/TodoViewPage';

export function AppRoutes() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<TodoListPage />} />
        <Route path="/todos/:id" element={<TodoViewPage />} />
        <Route path="/todos/:id/edit" element={<TodoEditPage />} />
        <Route path="/todos/:id/delete" element={<TodoDeletePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
