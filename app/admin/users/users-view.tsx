"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { WardUser } from "./actions";
import { AddUserDialog } from "./add-user-dialog";
import { RemoveUserButton } from "./remove-user-button";
export function UsersView({
  users,
  currentUserId,
}: {
  users: WardUser[];
  currentUserId: string;
}) {
  const t = useTranslations("admin.users");
  const [addOpen, setAddOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("count", { count: users.length })}
        </p>
      </header>

      <div className="flex justify-end">
        <AddUserDialog open={addOpen} onOpenChange={setAddOpen} />
      </div>

      {users.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <>
          {/* Desktop: table */}
          <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("email")}</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-2">
                        {u.name}
                        {u.is_self && <Badge variant="secondary">{t("you")}</Badge>}
                      </span>
                    </TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      <RemoveUserButton
                        user={u}
                        users={users}
                        currentUserId={currentUserId}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile: list */}
          <ul className="flex flex-col divide-y divide-border sm:hidden">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-1 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {u.name}
                    {u.is_self && <Badge variant="secondary">{t("you")}</Badge>}
                  </span>
                  <RemoveUserButton
                    user={u}
                    users={users}
                    currentUserId={currentUserId}
                  />
                </div>
                <span className="text-sm text-muted-foreground">{u.email}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
