import { store } from '../../../../store';
import { registerAIAgentToolHandler, type AIAgentToolHandler } from '../toolDispatcher';
import { NO_ROOM_REASON } from './agentElements';
import { hydrateAgentHistory } from './agentHistory';
import { executeWhiteboardCaptureSnapshotTool } from './snapshotCapture';
import { executeWhiteboardDrawChartTool } from './tools/drawChartTool';
import { executeWhiteboardDrawDiagramTool } from './tools/drawDiagramTool';
import { executeWhiteboardDrawFreehandSvgTool } from './tools/drawFreehandSvgTool';
import { executeWhiteboardDrawGraphTool } from './tools/drawGraphTool';
import { executeWhiteboardDrawShapesTool } from './tools/drawShapesTool';
import { executeWhiteboardLaserPointTool } from './tools/laserPointTool';
import { executeWhiteboardManageBoardTool, goToWhiteboardPage } from './tools/manageBoardTool';
import { executeWhiteboardMoveElementsTool } from './tools/moveElementsTool';
import { executeWhiteboardWriteContentTool } from './tools/writeContentTool';

const FRESH_SECTION = {
  layout: 'free_space',
  anchor_element_id: undefined,
  x: undefined,
  y: undefined,
};

// A full page continues on the next page of the default board; an office file's next page is another slide.
const continueOnNextPage =
  (tool: AIAgentToolHandler): AIAgentToolHandler =>
  async (args) => {
    const first = await tool(args);
    const { currentWhiteboardOfficeFileId, currentPage, totalPages } = store.getState().whiteboard;
    if (first.reason !== NO_ROOM_REASON || currentWhiteboardOfficeFileId !== 'default') {
      return first;
    }
    for (let page = currentPage + 1; page <= totalPages; page++) {
      await goToWhiteboardPage(page);
      const result = await tool({ ...args, ...FRESH_SECTION });
      if (result.reason !== NO_ROOM_REASON) {
        return result.ok ? { ...result, page, continued_on_new_page: true } : result;
      }
    }
    return first;
  };

/** Tool names match `b-server/pkg/services/insights/mcp/tools_client_specs.go`. */
export const WHITEBOARD_AGENT_TOOLS: Record<string, AIAgentToolHandler> = {
  whiteboard_write_content: continueOnNextPage(executeWhiteboardWriteContentTool),
  whiteboard_draw_shapes: continueOnNextPage(executeWhiteboardDrawShapesTool),
  whiteboard_draw_graph: continueOnNextPage(executeWhiteboardDrawGraphTool),
  whiteboard_draw_chart: continueOnNextPage(executeWhiteboardDrawChartTool),
  whiteboard_draw_freehand_svg: continueOnNextPage(executeWhiteboardDrawFreehandSvgTool),
  whiteboard_draw_diagram: continueOnNextPage(executeWhiteboardDrawDiagramTool),
  whiteboard_move_elements: executeWhiteboardMoveElementsTool,
  whiteboard_laser_point: executeWhiteboardLaserPointTool,
  whiteboard_manage_board: executeWhiteboardManageBoardTool,
  whiteboard_capture_snapshot: executeWhiteboardCaptureSnapshotTool,
};

/** Registers the whiteboard tools. Called once from the dispatcher. */
export const registerWhiteboardAgentTools = () => {
  for (const [name, handler] of Object.entries(WHITEBOARD_AGENT_TOOLS)) {
    registerAIAgentToolHandler(name, handler);
  }
  // Restore the undo history saved by the previous page load.
  void hydrateAgentHistory();
};
