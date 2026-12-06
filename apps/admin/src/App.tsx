import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminAuthProvider, useAdminAuth } from './hooks/useAdminAuth';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { OrdersPage } from './pages/OrdersPage';
import { DealersPage } from './pages/DealersPage';
import { ProductsPage } from './pages/ProductsPage';
import { ServicesPage } from './pages/ServicesPage';

const queryClient = new QueryClient();

function ProtectedRoutes() {
  const { isAdmin, loading } = useAdminAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-offwhite text-navy font-semibold">
        Verifying admin session...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={isAdmin ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route element={isAdmin ? <AdminLayout /> : <Navigate to="/login" replace />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/dealers" element={<DealersPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/services" element={<ServicesPage />} />
      </Route>
      <Route path="*" element={<Navigate to={isAdmin ? '/' : '/login'} replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <BrowserRouter>
          <ProtectedRoutes />
        </BrowserRouter>
      </AdminAuthProvider>
    </QueryClientProvider>
  );
}
