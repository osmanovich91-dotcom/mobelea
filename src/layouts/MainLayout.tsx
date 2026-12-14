import { Suspense } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { LoadingBlock } from '../components/Feedback';

export default function MainLayout() {
  return (
    <>
      <Header />
      <main id="main">
        <Suspense fallback={<LoadingBlock />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
