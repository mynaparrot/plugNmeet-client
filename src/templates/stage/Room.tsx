import React from 'react';

import Header from '../default/Header';
import { DefaultStage, StageDockingProvider } from '../sdk';
import StageConsole from './StageConsole';
import './style.css';

const Room = () => (
  <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
    <Header />
    <StageDockingProvider sidePanel webcamStrip>
      <DefaultStage />
    </StageDockingProvider>
    <StageConsole />
  </main>
);

export default Room;
