import React, { useState, type FormEvent } from "react";
import { grantAccess, revokeAccess, checkAccess } from "../services/blockchain";

export const AccessControl: React.FC = () => {
  const [doctorAddress, setDoctorAddress] = useState<string>("");
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string>("");

  async function handleGrant(e: FormEvent): Promise<void> {
    e.preventDefault();
    try {
      await grantAccess(doctorAddress);
      setMsg(`✅ Access granted to ${doctorAddress}`);
    } catch (err) {
      setMsg(`❌ ${err instanceof Error ? err.message : "Error"}`);
    }
  }

  async function handleRevoke(): Promise<void> {
    try {
      await revokeAccess(doctorAddress);
      setMsg(`🚫 Access revoked for ${doctorAddress}`);
    } catch (err) {
      setMsg(`❌ ${err instanceof Error ? err.message : "Error"}`);
    }
  }

  async function handleCheck(): Promise<void> {
    try {
      const { getCurrentAddress } = await import("../services/blockchain");
      const patientAddr = await getCurrentAddress();
      const result = await checkAccess(patientAddr, doctorAddress);
      setHasAccess(result);
    } catch (err) {
      setMsg(`❌ ${err instanceof Error ? err.message : "Error"}`);
    }
  }

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold">Permissions</h2>

      <form onSubmit={handleGrant} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-[10px] uppercase font-semibold tracking-wider text-wf-gray-300">
            Doctor Wallet Address
          </label>
          <input
            className="w-full bg-white border border-wf-border rounded-wf px-3 py-2 text-sm focus:border-wf-blue outline-none transition-colors"
            value={doctorAddress}
            onChange={(e) => setDoctorAddress(e.target.value)}
            placeholder="0x..."
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button 
            type="submit"
            className="bg-wf-blue text-white py-2.5 rounded-wf font-semibold text-xs btn-wf-hover"
          >
            Grant Access
          </button>
          <button 
            type="button" 
            onClick={handleRevoke}
            className="border border-wf-red text-wf-red py-2.5 rounded-wf font-semibold text-xs hover:bg-wf-red/5 transition-colors"
          >
            Revoke Access
          </button>
        </div>
        
        <button 
          type="button" 
          onClick={handleCheck}
          className="w-full bg-wf-near-black text-white py-2.5 rounded-wf font-semibold text-xs btn-wf-hover"
        >
          Check Permissions
        </button>
      </form>

      {hasAccess !== null && (
        <div className={`p-4 rounded-wf border text-xs font-medium flex items-center gap-2 ${hasAccess ? 'bg-wf-green/10 border-wf-green/20 text-wf-green' : 'bg-wf-red/10 border-wf-red/20 text-wf-red'}`}>
          <span className="text-lg">{hasAccess ? "✅" : "❌"}</span>
          <span>
            {hasAccess
              ? "This doctor has access to your records."
              : "This doctor does NOT have access."}
          </span>
        </div>
      )}
      
      {msg && !msg.includes(hasAccess ? "Access granted" : "Access revoked") && (
        <div className="p-3 rounded-wf bg-wf-blue/5 border border-wf-blue/10 text-wf-blue text-[11px] font-medium break-all">
          {msg}
        </div>
      )}
    </section>
  );
};
