import { useNavigate, Link } from 'react-router-dom';
import { useState, type ChangeEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { User, UserRoundCog, Pill, Check, ArrowRight, ArrowLeft, Wallet, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';


const ROLES = [
  { value: 'PATIENT' as const, label: 'Bệnh nhân', icon: User, desc: 'Quản lý hồ sơ bệnh án của bản thân' },
  { value: 'DOCTOR' as const, label: 'Bác sĩ', icon: UserRoundCog, desc: 'Khám bệnh, kê đơn và tạo bệnh án' },
  { value: 'PHARMACIST' as const, label: 'Dược sĩ', icon: Pill, desc: 'Xác nhận và phát thuốc theo đơn' },
] as const;

type Step = 'role' | 'info' | 'signing' | 'done';

export function RegisterPage() {
  const { registerWithWallet } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('role');
  const [role, setRole] = useState<'PATIENT' | 'DOCTOR' | 'PHARMACIST'>('PATIENT');
  const [form, setForm] = useState({ displayName: '', email: '', nationalId: '', phone: '', licenseNumber: '', specialty: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleRegister = async () => {
    if (!form.displayName.trim()) { setError('Vui lòng nhập tên hiển thị'); return; }
    setError('');
    setLoading(true);
    setStep('signing');
    try {
      await registerWithWallet({
        role,
        displayName: form.displayName,
        email: form.email || undefined,
        nationalId: form.nationalId || undefined,
        phone: form.phone || undefined,
        licenseNumber: form.licenseNumber || undefined,
        specialty: form.specialty || undefined,
      });
      setStep('done');
      setTimeout(() => navigate('/'), 1500);
    } catch (err: unknown) {
      const anyErr = err as { message?: string; response?: { data?: { message?: string } } };
      setError(anyErr.response?.data?.message || anyErr.message || 'Đăng ký thất bại');
      setStep('info');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full border border-wf-border rounded-[4px] px-3 py-2.5 text-sm focus:border-wf-blue outline-none transition-colors';
  const labelCls = 'block text-[10px] uppercase font-semibold tracking-[1.5px] text-wf-gray-300 mb-1.5';

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-wf-blue/10 text-wf-blue mb-4">
            <ShieldCheck size={32} />
          </div>
          <h1 className="text-3xl font-semibold">Medical<span className="text-wf-blue">Chain</span></h1>
          <p className="text-wf-gray-300 text-sm mt-2">Tạo tài khoản bằng ví MetaMask — không cần mật khẩu</p>
        </div>

        {step === 'role' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
            <h2 className="text-lg font-semibold">Bạn là ai?</h2>
            <div className="space-y-3">
              {ROLES.map((r) => {
                const Icon = r.icon;
                return (
                  <button key={r.value} type="button" onClick={() => setRole(r.value)}
                    className={`w-full flex items-center gap-4 p-4 rounded-[8px] border-2 text-left transition-all duration-200 ${role === r.value ? 'border-wf-blue bg-wf-blue/5' : 'border-wf-border hover:border-wf-border-hover'}`}>
                    <div className={`p-3 rounded-lg shrink-0 ${role === r.value ? 'bg-wf-blue/10 text-wf-blue' : 'bg-gray-100 text-gray-500'}`}><Icon size={24} /></div>
                    <div>
                      <p className={`font-semibold text-sm ${role === r.value ? 'text-wf-blue' : ''}`}>{r.label}</p>
                      <p className="text-xs text-wf-gray-300 mt-0.5">{r.desc}</p>
                    </div>
                    {role === r.value && <span className="ml-auto text-wf-blue"><Check size={20} /></span>}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setStep('info')} className="w-full bg-wf-blue text-white py-3 rounded-[4px] font-semibold text-sm hover:bg-[#0055d4] transition-colors flex items-center justify-center gap-2">
              Tiếp tục <ArrowRight size={16} />
            </button>
          </div>
        )}

        {step === 'info' && (
          <div className="space-y-5 animate-in fade-in slide-in-from-right-2">
            <div className="flex items-center gap-3 mb-6">
              <button onClick={() => setStep('role')} className="text-wf-gray-300 hover:text-wf-gray-700 text-sm flex items-center gap-1">
                <ArrowLeft size={14} /> Quay lại
              </button>
              <span className="text-sm font-medium border-l border-gray-200 pl-3">Thông tin tài khoản</span>
            </div>
            {error && <div className="p-3 rounded-[4px] bg-wf-red/10 text-wf-red text-sm border border-wf-red/20">{error}</div>}
            <div>
              <label className={labelCls}>Tên hiển thị *</label>
              <input name="displayName" value={form.displayName} onChange={handleChange} className={inputCls} placeholder="Họ và tên đầy đủ" required />
            </div>
            <div>
              <label className={labelCls}>Email (tùy chọn)</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} className={inputCls} placeholder="email@example.com" />
            </div>
            {role === 'PATIENT' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Số CCCD</label>
                  <input name="nationalId" value={form.nationalId} onChange={handleChange} className={inputCls} placeholder="Tùy chọn" />
                </div>
                <div>
                  <label className={labelCls}>Số điện thoại</label>
                  <input name="phone" value={form.phone} onChange={handleChange} className={inputCls} placeholder="Tùy chọn" />
                </div>
              </div>
            )}
            {role === 'DOCTOR' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Số CCHN</label>
                  <input name="licenseNumber" value={form.licenseNumber} onChange={handleChange} className={inputCls} placeholder="Số giấy phép" />
                </div>
                <div>
                  <label className={labelCls}>Chuyên khoa</label>
                  <input name="specialty" value={form.specialty} onChange={handleChange} className={inputCls} placeholder="Nội, Nhi, Tim mạch..." />
                </div>
              </div>
            )}
            <div className="p-4 rounded-[8px] bg-[#fafafa] border border-wf-border flex gap-3">
              <Wallet size={20} className="text-wf-blue shrink-0" />
              <p className="text-xs text-wf-gray-300 leading-relaxed">
                Sau khi nhấn nút, MetaMask sẽ yêu cầu bạn <strong className="text-wf-gray-700">ký một thông điệp</strong> để xác nhận quyền sở hữu ví.
              </p>
            </div>
            <button onClick={handleRegister} disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-wf-near-black text-white py-3.5 rounded-[4px] font-semibold text-sm hover:bg-[#1a1a1a] disabled:opacity-50 transition-all border border-transparent hover:border-wf-blue/30">
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Wallet size={18} className="text-wf-blue" />}
              Tạo tài khoản bằng MetaMask
            </button>
          </div>
        )}

        {step === 'signing' && (
          <div className="text-center space-y-6 py-10 animate-in fade-in scale-in-95">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-wf-blue/5 text-wf-blue relative">
              <Wallet size={40} />
              <div className="absolute inset-0 border-2 border-wf-blue border-t-transparent rounded-full animate-spin" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Đang chờ xác nhận từ MetaMask</h2>
              <p className="text-sm text-wf-gray-300 mt-2">Vui lòng mở MetaMask và ký thông điệp xác thực...</p>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="text-center space-y-4 py-10 animate-in fade-in scale-in-95">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-wf-green/10 text-wf-green mb-4">
              <CheckCircle2 size={48} />
            </div>
            <h2 className="text-xl font-semibold">Đăng ký thành công!</h2>
            <p className="text-sm text-wf-gray-300">Đang chuyển hướng đến Dashboard...</p>
          </div>
        )}

        {(step === 'role' || step === 'info') && (
          <p className="mt-8 text-center text-sm text-wf-gray-300">
            Đã có tài khoản?{' '}
            <Link to="/login" className="text-wf-blue font-medium hover:underline">Đăng nhập</Link>
          </p>
        )}
      </div>
    </div>
  );
}
