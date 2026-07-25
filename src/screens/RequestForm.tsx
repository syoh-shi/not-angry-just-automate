import { useState } from "react";
import { RequestFormData } from "../types";

export function RequestForm(props: { onSubmit: (data: RequestFormData) => void }) {
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [contractNumber, setContractNumber] = useState("");
  const [purpose, setPurpose] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageBase64((reader.result as string).split(",")[1]);
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    props.onSubmit({ customerName, address, contractNumber, purpose, imageBase64 });
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        顧客名
        <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
      </label>
      <label>
        住所
        <input value={address} onChange={(e) => setAddress(e.target.value)} required />
      </label>
      <label>
        契約番号
        <input value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} required />
      </label>
      <label>
        目的
        <textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
      </label>
      <label>
        参考画像（任意）
        <input type="file" accept="image/*" onChange={handleImageChange} />
      </label>
      <button type="submit">通話開始</button>
    </form>
  );
}
