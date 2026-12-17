import { closeAppDatabase } from "@/lib/db";
import { indexKnowledge } from "@/lib/knowledge";

indexKnowledge()
  .then(({ documents, chunks }) => {
    console.log(`Indexed ${documents} documents and ${chunks} chunks.`);
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeAppDatabase);
