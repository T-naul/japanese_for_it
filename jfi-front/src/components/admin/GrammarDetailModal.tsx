// 'use client';

// import React from 'react';
// import { X, FileText } from 'lucide-react';
// import { Grammar, STATUS_LABELS } from '@/types';
// import { FuriganaText } from '@/components/common/common_fuc';

// interface GrammarDetailModalProps {
//   item: Grammar | null;
//   onClose: () => void;
// }

// export default function GrammarDetailModal({ item, onClose }: GrammarDetailModalProps) {
//   if (!item) return null;

//   const statusInfo = STATUS_LABELS[item.status];

//   return (
//     <div className="fixed inset-0 z-50 flex justify-center p-4 bg-stone-900/40 backdrop-blur-sm overflow-y-auto scrollbar-hide [align-items:safe_center]">
//       <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
//         {/* Header */}
//         <div className="flex items-start justify-between border-b border-slate-800 pb-4">
//           <div className="flex items-center gap-3">
//             <div className="w-12 h-12 rounded-xl bg-violet-600/20 text-violet-400 border border-violet-500/30 flex items-center justify-center font-extrabold text-2xl">
//               <FileText className="w-6 h-6 text-violet-400" />
//             </div>
//             <div>
//               <h3 className="text-xl font-bold text-white text-violet-300">{item.pattern}</h3>
//               <div className="flex items-center gap-2 text-xs mt-1">
//                 <span
//                   className={`font-semibold px-2 py-0.5 rounded-full border ${
//                     statusInfo?.color || 'bg-slate-800 text-slate-300'
//                   }`}
//                 >
//                   {statusInfo?.label || item.status}
//                 </span>
//                 <span className="text-slate-400 font-mono">v{item.version}</span>
//               </div>
//             </div>
//           </div>
//           <button
//             onClick={onClose}
//             className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
//           >
//             <X className="w-5 h-5" />
//           </button>
//         </div>

//         {/* Body */}
//         <div className="space-y-4 text-sm">
//           <div>
//             <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
//               Ý nghĩa:
//             </span>
//             <ul className="mt-1 space-y-1">
//               {item.meaning
//                 .split('\n')
//                 .filter(Boolean)
//                 .map((line, i) => (
//                   <li key={i} className="text-slate-200 font-medium flex gap-2">
//                     <span className="text-violet-400">•</span>
//                     <span>{line}</span>
//                   </li>
//                 ))}
//             </ul>
//           </div>

//           {item.explanation && (
//             <div>
//               <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
//                 Giải thích & Phân tích cấu trúc:
//               </span>
//               <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
//                 {item.explanation.replaceAll('=', '\n')}
//               </p>
//             </div>
//           )}

//           {item.examples && item.examples.length > 0 && (
//             <div className="p-3.5 space-y-1">
//               <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
//                 Ví dụ:
//               </span>
//               <ul className="mt-1 space-y-1">
//                 {item.examples.map((example, index) => (
//                   <li key={example.id || index} className="p-3">
//                     <p className="text-base text-slate-100 font-semibold mt-1 leading-relaxed">
//                         {example.japanese_with_furigana ? (
//                           <FuriganaText text={example.japanese_with_furigana} />
//                         ) : (
//                           <span>{example.japanese}</span>
//                         )}
//                     </p>
//                     {example.vietnamese && (
//                       <p className="text-xs text-slate-300 italic mt-1">{example.vietnamese}</p>
//                     )}
//                   </li>
//                 ))}
//               </ul>
//             </div>
//           )}

//           {item.tags && item.tags.length > 0 && (
//             <>
//               <span className="text-xs font-semibold text-slate-400">Tags:</span>
//               <div className="flex flex-wrap gap-2 mt-1.5">
//                 {item.tags.map((tag) => (
//                   <span
//                     key={tag.id}
//                     className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300"
//                   >
//                     {tag.category.name}: {tag.name}
//                   </span>
//                 ))}
//               </div>
//             </>
//           )}
//         </div>

//         {/* Footer */}
//         <div className="pt-3 border-t border-slate-800 flex justify-end">
//           <button
//             onClick={onClose}
//             className="px-4 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700 transition"
//           >
//             Đóng
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// }