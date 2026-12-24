/** Adds the editorial board. Safe to run again: existing names are updated, not duplicated. */
import { BoardRole, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const chief = ["Dr. Sanket Lodha"];
const associates = [
  "Hanna Victorio-Reambonanza",
  "Dr. Chanpreet Kaur Ranjit Singh Gulati",
  "Assoc. Prof. Dr. M. Fariz Fadillah Mardianto",
  "Dr. Sita Nirmala Kumaraswamy",
  "Dr. Pravin P. Kulkarni",
];

async function add(fullName: string, boardRole: BoardRole, designation: string, displayOrder: number) {
  const found = await prisma.editorialBoardMember.findFirst({ where: { fullName } });
  if (found) {
    await prisma.editorialBoardMember.update({
      where: { id: found.id },
      data: { boardRole, displayOrder, isActive: true },
    });
  } else {
    await prisma.editorialBoardMember.create({
      data: { fullName, boardRole, designation, institution: "", displayOrder },
    });
  }
  console.log(`OK  ${fullName} (${designation})`);
}

async function main() {
  await prisma.editorialBoardMember.deleteMany({ where: { fullName: "Dr. Laxman K Gouda" } });
  for (const [i, n] of chief.entries()) await add(n, BoardRole.EDITOR_IN_CHIEF, "Editor-in-Chief", i + 1);
  for (const [i, n] of associates.entries()) await add(n, BoardRole.ASSOCIATE_EDITOR, "Associate Editor", i + 1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
