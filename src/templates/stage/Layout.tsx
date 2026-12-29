import React from 'react';

import Header from '../default/Header';
import { DefaultStage } from '../sdk';
import StageConsole from './StageConsole';
import './style.css';

const Layout = () => (
  <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
    <Header />
    <DefaultStage />
    <StageConsole />
  </main>
);

export default Layout;
