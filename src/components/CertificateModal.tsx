import { X, Download, Award } from 'lucide-react';
import { useRef } from 'react';

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  skillName: string;
  score: number;
  date: string;
}

export function CertificateModal({ isOpen, onClose, studentName, skillName, score, date }: CertificateModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const handleDownload = () => {
    window.print();
  };

  return (
    <div className="certificate-modal-overlay fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[100] print:p-0 print:bg-white print:block print:static">
      
      {/* Modal Container */}
      <div className="certificate-preview bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] print:block print:max-h-none print:shadow-none print:w-full print:bg-transparent print:overflow-visible">
        
        {/* Header (Hidden during print) */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Award className="text-amber-500" /> Certificate Generated
          </h2>
          <div className="flex gap-2">
            <button onClick={handleDownload} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
              <Download size={16} /> Download / Print
            </button>
            <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-lg transition">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Scrollable area for preview */}
        <div className="p-8 overflow-y-auto bg-slate-100 flex justify-center print:p-0 print:bg-transparent print:overflow-visible print:block print:h-screen print:w-screen print:items-center print:justify-center">
          
          {/* Certificate Design */}
          <div 
            ref={printRef}
            className="certificate-paper w-[800px] h-[550px] bg-white relative p-12 text-center border-[16px] border-double border-indigo-900 shadow-xl flex flex-col justify-between print:w-[100vw] print:h-[100vh] print:p-16 print:border-[24px] print:shadow-none print:m-0 print:box-border"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            {/* Background Watermark */}
            <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
              <Award size={400} />
            </div>

            <div className="relative z-10 h-full flex flex-col justify-between">
              
              {/* Header */}
              <div>
                <h1 className="text-4xl print:text-5xl font-bold text-indigo-900 uppercase tracking-widest mb-2 print:mb-4">Certificate of Achievement</h1>
                <p className="text-slate-500 italic text-lg print:text-2xl">This is to certify that</p>
              </div>

              {/* Body */}
              <div>
                <h2 className="text-5xl print:text-7xl font-extrabold text-slate-800 border-b-2 border-slate-300 inline-block px-8 pb-2 mb-4 print:mb-6">
                  {studentName}
                </h2>
                <p className="text-slate-600 text-lg print:text-2xl">has successfully passed the assessment for</p>
                <h3 className="text-3xl print:text-5xl font-bold text-indigo-700 mt-2 print:mt-4">{skillName}</h3>
              </div>

              {/* Footer */}
              <div className="flex justify-between items-end mt-8 print:mt-12">
                <div className="text-left">
                  <p className="text-sm print:text-lg text-slate-500 uppercase tracking-wider">Date</p>
                  <p className="font-semibold text-slate-800 print:text-xl">{date}</p>
                </div>
                
                <div className="flex flex-col items-center">
                  <div className="w-24 h-24 print:w-32 print:h-32 rounded-full border-4 print:border-8 border-amber-500 flex items-center justify-center flex-col bg-amber-50">
                    <span className="text-xs print:text-base text-amber-700 font-bold uppercase">Score</span>
                    <span className="text-2xl print:text-4xl font-extrabold text-amber-600">{score}%</span>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-sm print:text-lg text-slate-500 uppercase tracking-wider">Issued By</p>
                  <p className="font-bold text-indigo-900 text-xl print:text-3xl">SkillBridge</p>
                </div>
              </div>
              
            </div>
          </div>
        </div>
      </div>
      
      {/* Print Styles */}
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 0; 
          }
          
          body {
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          
          body * {
            visibility: hidden;
          }
          
          .fixed, .fixed * {
            visibility: visible;
          }
          
          .fixed {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
            display: block !important; /* Change to block to allow full width */
          }

          button {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}