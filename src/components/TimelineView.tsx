import React from 'react';
import { motion } from 'motion/react';
import { OntologyData, OntologyNode } from '../services/geminiService';
import { Clock, ArrowRight } from 'lucide-react';

interface TimelineViewProps {
  data: OntologyData;
  onNodeClick?: (node: OntologyNode) => void;
}

const TimelineView: React.FC<TimelineViewProps> = ({ data, onNodeClick }) => {
  // Sort nodes by order or date if available
  const sortedNodes = [...data.nodes].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <div className="w-full h-full bg-slate-50 p-8 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-12 relative">
        {/* Vertical line for the timeline */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 z-0" style={{ backgroundColor: '#e0e7ff' }} />

        {sortedNodes.map((node, index) => {
          // Find edges that connect this node to the next one to show "changes"
          const nextNode = sortedNodes[index + 1];
          const connectionToNext = nextNode 
            ? data.edges.find(e => e.source === node.id && e.target === nextNode.id)
            : null;

          return (
            <div key={node.id} className="relative z-10">
              <div className="flex items-start gap-8">
                {/* Timeline dot */}
                <motion.button
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: index * 0.1 }}
                  onClick={() => onNodeClick?.(node)}
                  className="w-16 h-16 rounded-full bg-white border-4 shadow-lg flex items-center justify-center hover:scale-110 transition-transform flex-shrink-0"
                  style={{ borderColor: '#6366f1', color: '#4f46e5' }}
                >
                  <Clock size={24} />
                </motion.button>

                {/* Content card */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 + 0.1 }}
                  className="flex-1 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => onNodeClick?.(node)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#6366f1' }}>
                      {node.date || `Vaihe ${node.order || index + 1}`}
                    </span>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded text-[10px] font-bold uppercase">
                      {node.type}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 mb-2">{node.label}</h3>
                  <p className="text-sm text-slate-600 line-clamp-2">{node.description}</p>
                </motion.div>
              </div>

              {/* Connection/Change label */}
              {connectionToNext && (
                <div className="ml-8 my-4 py-2 flex items-center gap-3">
                  <div className="w-0.5 h-8 ml-[31px]" style={{ backgroundColor: 'rgba(99, 102, 241, 0.3)' }} />
                  <div 
                    className="px-3 py-1 rounded-full text-[10px] font-bold border flex items-center gap-2"
                    style={{ backgroundColor: '#f5f3ff', color: '#4338ca', borderColor: '#ddd6fe' }}
                  >
                    <ArrowRight size={12} />
                    {connectionToNext.label}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TimelineView;
