import React from 'react';

import { DefaultStage } from '../sdk';
import Header from './Header';
import Footer from './Footer';

const Layout = () => (
  <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
    <Header />
    <DefaultStage />
    <Footer />
  </main>
);

export default Layout;
