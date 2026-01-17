import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, 
  Trash2, 
  Wand2, 
  BarChart2, 
  Grid as GridIcon, 
  MessageSquare,
  Search,
  Download,
  MoreHorizontal,
  DollarSign,
  Globe,
  Building2
} from 'lucide-react';
import { utils, writeFile } from 'xlsx';
import { Employee, ViewMode } from './types';
import Dashboard from './components/Dashboard';
import ChatSidebar from './components/ChatSidebar';
import { generateSalaryData, analyzeSelection } from './services/geminiService';
import { v4 as uuidv4 } from 'uuid';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'INR', 'NGN'];

const INITIAL_DATA: Employee[] = [
  { id: '1', name: 'John Smith', role: 'Senior Developer', department: 'Engineering', baseSalary: 110000, bonus: 15000, taxRate: 24, deductions: 2500, netPay: 86100 },
  { id: '2', name: 'Sarah Johnson', role: 'Marketing Director', department: 'Marketing', baseSalary: 95000, bonus: 8000, taxRate: 22, deductions: 2000, netPay: 72100 },
  { id: '3', name: 'Michael Chen', role: 'Product Manager', department: 'Product', baseSalary: 105000, bonus: 10000, taxRate: 23, deductions: 2200, netPay: 80850 },
];

function App() {
  // --- State ---
  const [data, setData] = useState<Employee[]>(() => {
    const saved = localStorage.getItem('mine_office_data');
    return saved ? JSON.parse(saved) : INITIAL_DATA;
  });
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currency, setCurrency] = useState('USD');
  
  // Save to local storage
  useEffect(() => {
    localStorage.setItem('mine_office_data', JSON.stringify(data));
  }, [data]);

  // --- Helper ---
  const formatCurrency = (val: number) => {
    const locales: Record<string, string> = {
      'USD': 'en-US',
      'EUR': 'de-DE',
      'GBP': 'en-GB',
      'JPY': 'ja-JP',
      'CAD': 'en-CA',
      'AUD': 'en-AU',
      'INR': 'en-IN',
      'NGN': 'en-NG'
    };
    return new Intl.NumberFormat(locales[currency] || 'en-US', { 
      style: 'currency', 
      currency: currency, 
      minimumFractionDigits: 0,
      maximumFractionDigits: 0 
    }).format(val);
  };

  // --- Actions ---

  const calculateNetPay = (e: Employee) => {
    const gross = e.baseSalary + e.bonus;
    const tax = gross * (e.taxRate / 100);
    return gross - tax - e.deductions;
  };

  const updateEmployee = (id: string, field: keyof Employee, value: string | number) => {
    setData(prev => prev.map(emp => {
      if (emp.id !== id) return emp;
      
      const updated = { ...emp, [field]: value };
      // Recalculate net pay if financial fields change
      if (['baseSalary', 'bonus', 'taxRate', 'deductions'].includes(field)) {
        updated.netPay = calculateNetPay(updated);
      }
      return updated;
    }));
  };

  const addRow = () => {
    const newRow: Employee = {
      id: uuidv4(),
      name: '',
      role: '',
      department: '',
      baseSalary: 0,
      bonus: 0,
      taxRate: 0,
      deductions: 0,
      netPay: 0
    };
    setData([...data, newRow]);
  };

  const deleteSelected = () => {
    setData(data.filter(e => !selection.has(e.id)));
    setSelection(new Set());
  };

  const handleGenerateData = async () => {
    const context = window.prompt("What type of business is this? (e.g., 'Bakery', 'Tech Startup', 'Law Firm')", "General Office");
    if (!context) return; // User cancelled

    setIsGenerating(true);
    try {
      const newEmployeesRaw = await generateSalaryData(5, currency, context);
      const newEmployees: Employee[] = newEmployeesRaw.map(e => {
        const fullEmp = {
          id: uuidv4(),
          name: e.name || 'Unknown',
          role: e.role || 'Staff',
          department: e.department || 'General',
          baseSalary: e.baseSalary || 50000,
          bonus: e.bonus || 0,
          taxRate: e.taxRate || 20,
          deductions: e.deductions || 0,
          netPay: 0
        };
        fullEmp.netPay = calculateNetPay(fullEmp);
        return fullEmp;
      });
      setData(prev => [...prev, ...newEmployees]);
    } catch (err) {
      alert("Failed to generate data. Check API Key.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSmartAnalysis = async () => {
    if (selection.size === 0) {
      alert("Please select rows to analyze.");
      return;
    }
    const selectedRows = data.filter(e => selection.has(e.id));
    setIsGenerating(true);
    try {
      const insight = await analyzeSelection(selectedRows, currency);
      alert(`Gemini Analysis (${currency}):\n\n${insight}`);
    } catch (e) {
      alert("Analysis failed.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportExcel = () => {
    const exportData = data.map(emp => ({
      Name: emp.name,
      Role: emp.role,
      Department: emp.department,
      [`Base Salary (${currency})`]: emp.baseSalary,
      [`Bonus (${currency})`]: emp.bonus,
      "Tax Rate (%)": emp.taxRate,
      [`Deductions (${currency})`]: emp.deductions,
      [`Net Pay (${currency})`]: emp.netPay
    }));

    const ws = utils.json_to_sheet(exportData);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, "Payroll Data");
    
    // Generate filename with timestamp
    const dateStr = new Date().toISOString().split('T')[0];
    writeFile(wb, `MineOffice_Payroll_${dateStr}.xlsx`);
  };

  const toggleSelection = (id: string) => {
    const newSet = new Set(selection);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelection(newSet);
  };

  const selectAll = () => {
    if (selection.size === data.length) setSelection(new Set());
    else setSelection(new Set(data.map(e => e.id)));
  };

  const filteredData = data.filter(d => 
    d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    d.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.department.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // --- Render ---

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900 font-sans">
      
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm h-16 flex items-center px-4 justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-700 to-blue-500 bg-clip-text text-transparent">Mine Office</h1>
        </div>
        
        <div className="flex items-center gap-3">
           {/* Currency Selector */}
           <div className="flex items-center gap-2 bg-gray-100 p-1 px-3 rounded-lg border border-gray-200">
             <Globe className="w-4 h-4 text-gray-500" />
             <select 
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="bg-transparent border-none text-sm font-medium text-gray-700 focus:ring-0 cursor-pointer outline-none"
             >
               {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
             </select>
           </div>

           {/* View Toggle */}
           <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            <button 
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              title="Grid View"
            >
              <GridIcon className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setViewMode('dashboard')}
              className={`p-2 rounded-md transition-all ${viewMode === 'dashboard' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              title="Dashboard View"
            >
              <BarChart2 className="w-4 h-4" />
            </button>
          </div>

          <button 
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
              isChatOpen ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-200 hover:bg-gray-50'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline font-medium">AI Helper</span>
          </button>
        </div>
      </header>

      {/* Main Toolbar */}
      <div className="bg-white border-b border-gray-200 py-3 px-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button onClick={addRow} className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 shadow-sm text-sm font-medium transition">
            <Plus className="w-4 h-4" /> Add Row
          </button>
          
          <div className="h-6 w-px bg-gray-300 mx-2"></div>

          <button 
            onClick={handleGenerateData} 
            disabled={isGenerating}
            className="flex items-center gap-2 px-3 py-1.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-md hover:bg-purple-100 text-sm font-medium transition disabled:opacity-50"
          >
            <Wand2 className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} /> 
            {isGenerating ? 'Generating...' : 'Auto-Fill (AI)'}
          </button>

           <button 
            onClick={handleSmartAnalysis} 
            disabled={selection.size === 0 || isGenerating}
            className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md hover:bg-indigo-100 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <SparklesIcon className="w-4 h-4" /> 
            Analyze
          </button>

          <button 
            onClick={handleExportExcel} 
            className="flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-md hover:bg-green-100 text-sm font-medium transition"
          >
            <Download className="w-4 h-4" /> 
            Export Excel
          </button>

          {selection.size > 0 && (
            <button onClick={deleteSelected} className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded-md hover:bg-red-100 text-sm font-medium transition ml-2">
              <Trash2 className="w-4 h-4" /> Delete ({selection.size})
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-4 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-64"
          />
        </div>
      </div>

      {/* Content Area */}
      <main className="flex-1 overflow-hidden relative">
        {viewMode === 'grid' ? (
          <div className="h-full overflow-auto bg-gray-50 p-6">
            <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="p-4 w-10">
                      <input 
                        type="checkbox" 
                        checked={selection.size === data.length && data.length > 0} 
                        onChange={selectAll}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                    </th>
                    <th className="p-4 w-48">Name</th>
                    <th className="p-4 w-40">Role</th>
                    <th className="p-4 w-40">Department</th>
                    <th className="p-4 w-32 text-right">Base Salary</th>
                    <th className="p-4 w-32 text-right">Bonus</th>
                    <th className="p-4 w-24 text-right">Tax (%)</th>
                    <th className="p-4 w-32 text-right">Deductions</th>
                    <th className="p-4 w-32 text-right bg-gray-50">Net Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredData.map((emp) => (
                    <tr key={emp.id} className={`hover:bg-blue-50/50 transition-colors group ${selection.has(emp.id) ? 'bg-blue-50' : ''}`}>
                      <td className="p-4">
                        <input 
                          type="checkbox" 
                          checked={selection.has(emp.id)} 
                          onChange={() => toggleSelection(emp.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer opacity-0 group-hover:opacity-100 checked:opacity-100 transition-opacity"
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          className="w-full h-full p-4 bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500"
                          value={emp.name} 
                          onChange={(e) => updateEmployee(emp.id, 'name', e.target.value)}
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          className="w-full h-full p-4 bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500"
                          value={emp.role} 
                          onChange={(e) => updateEmployee(emp.id, 'role', e.target.value)}
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          className="w-full h-full p-4 bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500"
                          value={emp.department} 
                          onChange={(e) => updateEmployee(emp.id, 'department', e.target.value)}
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          type="number"
                          className="w-full h-full p-4 text-right bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500 font-mono text-gray-700"
                          value={emp.baseSalary} 
                          onChange={(e) => updateEmployee(emp.id, 'baseSalary', parseFloat(e.target.value) || 0)}
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          type="number"
                          className="w-full h-full p-4 text-right bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500 font-mono text-gray-700"
                          value={emp.bonus} 
                          onChange={(e) => updateEmployee(emp.id, 'bonus', parseFloat(e.target.value) || 0)}
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          type="number"
                          className="w-full h-full p-4 text-right bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500 font-mono text-gray-700"
                          value={emp.taxRate} 
                          onChange={(e) => updateEmployee(emp.id, 'taxRate', parseFloat(e.target.value) || 0)}
                        />
                      </td>
                      <td className="p-0">
                        <input 
                          type="number"
                          className="w-full h-full p-4 text-right bg-transparent outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-blue-500 font-mono text-gray-700"
                          value={emp.deductions} 
                          onChange={(e) => updateEmployee(emp.id, 'deductions', parseFloat(e.target.value) || 0)}
                        />
                      </td>
                      <td className="p-4 text-right font-mono font-medium text-gray-900 bg-gray-50">
                        {formatCurrency(emp.netPay)}
                      </td>
                    </tr>
                  ))}
                  {filteredData.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-gray-400">
                        No records found. Add a row or use AI Auto-Fill.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-4 text-sm text-gray-500">
              Showing {filteredData.length} records.
            </div>
          </div>
        ) : (
          <div className="h-full overflow-auto">
            <Dashboard data={filteredData} currency={currency} />
          </div>
        )}
        
        {/* Chat Sidebar Overlay */}
        <ChatSidebar isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} data={data} currency={currency} />
      </main>
    </div>
  );
}

function SparklesIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      {...props}
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}

export default App;