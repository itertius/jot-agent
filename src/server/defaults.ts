export const DEFAULT_CATEGORIES: {
  name: string;
  nameTh: string;
  type: "income" | "expense";
  icon: string;
  color: string;
}[] = [
  { name: "Food & Drink", nameTh: "อาหารและเครื่องดื่ม", type: "expense", icon: "utensils", color: "chart-1" },
  { name: "Groceries", nameTh: "ของใช้/ซูเปอร์มาร์เก็ต", type: "expense", icon: "shopping-basket", color: "chart-2" },
  { name: "Transport", nameTh: "การเดินทาง", type: "expense", icon: "bus", color: "chart-3" },
  { name: "Shopping", nameTh: "ช้อปปิ้ง", type: "expense", icon: "shopping-bag", color: "chart-4" },
  { name: "Bills & Utilities", nameTh: "บิลและสาธารณูปโภค", type: "expense", icon: "receipt", color: "chart-5" },
  { name: "Housing", nameTh: "ที่อยู่อาศัย", type: "expense", icon: "home", color: "chart-2" },
  { name: "Health", nameTh: "สุขภาพ", type: "expense", icon: "heart-pulse", color: "chart-3" },
  { name: "Education", nameTh: "การศึกษา", type: "expense", icon: "graduation-cap", color: "chart-4" },
  { name: "Entertainment", nameTh: "บันเทิง", type: "expense", icon: "gamepad-2", color: "chart-1" },
  { name: "Subscriptions", nameTh: "สมาชิกรายเดือน", type: "expense", icon: "repeat", color: "chart-5" },
  { name: "Transfer out", nameTh: "โอนออก", type: "expense", icon: "arrow-up-right", color: "chart-5" },
  { name: "Other", nameTh: "อื่นๆ", type: "expense", icon: "circle", color: "chart-5" },
  { name: "Salary", nameTh: "เงินเดือน", type: "income", icon: "briefcase", color: "chart-4" },
  { name: "Freelance", nameTh: "งานอิสระ", type: "income", icon: "laptop", color: "chart-2" },
  { name: "Transfer in", nameTh: "โอนเข้า", type: "income", icon: "arrow-down-left", color: "chart-4" },
  { name: "Gift", nameTh: "ของขวัญ/เงินให้", type: "income", icon: "gift", color: "chart-3" },
  { name: "Other income", nameTh: "รายได้อื่นๆ", type: "income", icon: "circle", color: "chart-5" },
];
