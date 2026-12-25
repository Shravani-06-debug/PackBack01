import { db } from "@/lib/db";
import { translate } from "@/lib/i18n";
import Deposits from "./Deposits";
import Wallet from "./Wallet";
import Transport from "./Transport";
import Community from "./Community";
import Admin from "./Admin";
import Sales from "./Sales";
import type { User } from "@prisma/client";
const tasks = {
  Resident: "Confirm handovers and follow your material.",
  Attendant: "Record deposits and prepare bags for collection.",
  Driver: "Collect sealed bags from your assigned stops.",
  Sorter: "Check incoming weights and prepare lots.",
  Buyer: "Check deliveries and confirm accepted material.",
  Admin: "Manage collection points and monitor recovery.",
};
export async function Workspace({ user }: { user: User }) {
  const tr = await translate(user.role === "Resident");
  return (
    <section>
      <h2>
        {user.pointId
          ? "Collection point · " +
            (
              await db.collectionPoint.findUniqueOrThrow({
                where: { id: user.pointId },
              })
            ).partnerName
          : user.societyId || tr("Workspace")}
      </h2>
      <p>{tr(tasks[user.role as keyof typeof tasks])}</p>
      {user.role === "Admin" && <Admin />}
      {["Resident", "Attendant"].includes(user.role) && (
        <Deposits user={user} />
      )}
      {user.role === "Resident" && <Wallet user={user} />}
      {["Admin", "Attendant", "Sorter", "Driver"].includes(user.role) && (
        <Transport user={user} />
      )}
      {["Admin", "Buyer"].includes(user.role) && <Sales user={user} />}
      {["Admin", "Resident", "Driver", "Attendant"].includes(user.role) && (
        <Community user={user} />
      )}
    </section>
  );
}
