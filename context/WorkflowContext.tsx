
import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { WorkflowState, OrchestrationState, ExecutionTrace, TimelineEvent } from '../types';

interface ExtendedWorkflowState extends WorkflowState {
  isReplayPlaying: boolean;
}

type Action = 
  | { type: 'SET_PHASE'; phase: OrchestrationState }
  | { type: 'ADD_TRACE'; trace: ExecutionTrace }
  | { type: 'SET_TRACES'; traces: ExecutionTrace[] }
  | { type: 'ADD_EVENT'; event: TimelineEvent }
  | { type: 'SET_TIMELINE'; timeline: TimelineEvent[] }
  | { type: 'SET_ERROR'; error: string | undefined }
  | { type: 'RESET'; phase?: OrchestrationState }
  | { type: 'RESTORE_WORKFLOW', traces: ExecutionTrace[], timeline: TimelineEvent[], phase: OrchestrationState }
  | { type: 'SET_REPLAY'; isReplay: boolean; index: number }
  | { type: 'SET_REPLAY_PLAYING'; isPlaying: boolean };

const initialState: ExtendedWorkflowState = {
  currentPhase: OrchestrationState.IDLE,
  traces: [],
  timeline: [],
  isReplayMode: false,
  replayIndex: 0,
  isReplayPlaying: false,
};

function workflowReducer(state: ExtendedWorkflowState, action: Action): ExtendedWorkflowState {
  switch (action.type) {
    case 'SET_PHASE':
      return { ...state, currentPhase: action.phase, error: action.phase === OrchestrationState.FAILED ? state.error : undefined };
    case 'ADD_TRACE': {
      const filtered = state.traces.filter(t => 
        !(t.status === 'RUNNING' && t.taskType === action.trace.taskType && t.taskIndex === action.trace.taskIndex)
      );
      return { ...state, traces: [...filtered, action.trace] };
    }
    case 'SET_TRACES':
      return { ...state, traces: action.traces };
    case 'ADD_EVENT':
      return { ...state, timeline: [...state.timeline, action.event] };
    case 'SET_TIMELINE':
      return { ...state, timeline: action.timeline };
    case 'SET_ERROR':
      return { ...state, error: action.error, currentPhase: action.error ? OrchestrationState.FAILED : state.currentPhase };
    case 'RESTORE_WORKFLOW':
      return {
        ...initialState,
        traces: action.traces,
        timeline: action.timeline,
        currentPhase: action.phase
      };
    case 'SET_REPLAY':
      return { ...state, isReplayMode: action.isReplay, replayIndex: action.index, isReplayPlaying: action.isReplay ? state.isReplayPlaying : false };
    case 'SET_REPLAY_PLAYING':
      return { ...state, isReplayPlaying: action.isPlaying };
    case 'RESET':
      return { ...initialState, currentPhase: action.phase || OrchestrationState.IDLE };
    default:
      return state;
  }
}

const WorkflowContext = createContext<{
  state: ExtendedWorkflowState;
  dispatch: React.Dispatch<Action>;
} | undefined>(undefined);

export const WorkflowProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(workflowReducer, initialState);
  return (
    <WorkflowContext.Provider value={{ state, dispatch }}>
      {children}
    </WorkflowContext.Provider>
  );
};

export const useWorkflow = () => {
  const context = useContext(WorkflowContext);
  if (!context) throw new Error('useWorkflow must be used within WorkflowProvider');
  return context;
};
