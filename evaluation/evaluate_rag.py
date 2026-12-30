import csv
import json
import sys
from pathlib import Path


# Project paths
PROJECT_DIR = Path(__file__).resolve().parents[1]
SERVER_DIR = PROJECT_DIR / "server"

sys.path.insert(0, str(SERVER_DIR))

from src.rag.retrieval import search_documents


def evaluate_rag():

    # Load evaluation questions
    evaluation_dir = Path(__file__).parent
    questions_path = evaluation_dir / "golden_questions.json"

    with open(questions_path, "r", encoding="utf-8") as file:
        questions = json.load(file)

    total_questions = len(questions)

    if total_questions == 0:
        print("No evaluation questions found")
        return

    total_recall = 0
    total_hits = 0
    total_mrr = 0

    evaluation_results = []

    for index, item in enumerate(questions, start=1):

        question = item["question"]

        expected_ids = set(
            str(doc_id)
            for doc_id in item["relevant_document_ids"]
        )

        if not expected_ids:
            raise ValueError(
                f"Question {index} has no relevant document IDs"
            )

        # Retrieve top 5 chunks
        retrieved = search_documents(
            question=question,
            top_k=5,
        )

        retrieved_ids = [
            str(result["document_id"])
            for result in retrieved
        ]

        # Find relevant documents
        relevant_found = expected_ids.intersection(retrieved_ids)

        # Recall@5
        recall = len(relevant_found) / len(expected_ids)

        # Hit Rate@5
        hit = 1 if relevant_found else 0

        # Reciprocal Rank
        reciprocal_rank = 0

        for rank, doc_id in enumerate(retrieved_ids, start=1):

            if doc_id in expected_ids:
                reciprocal_rank = 1 / rank
                break

        total_recall += recall
        total_hits += hit
        total_mrr += reciprocal_rank

        evaluation_results.append({
            "question_no": index,
            "question": question,
            "expected_document_ids": sorted(expected_ids),
            "retrieved_document_ids": retrieved_ids,
            "relevant_found": sorted(relevant_found),
            "recall_at_5": round(recall, 4),
            "hit_at_5": hit,
            "reciprocal_rank": round(reciprocal_rank, 4),
        })

        print(
            f"Q{index}: "
            f"Recall@5={recall:.2f}, "
            f"Hit={hit}, "
            f"RR={reciprocal_rank:.2f}"
        )

    # Calculate average metrics
    avg_recall = total_recall / total_questions
    hit_rate = total_hits / total_questions
    mrr = total_mrr / total_questions

    summary = {
        "total_questions": total_questions,
        "top_k": 5,
        "recall_at_5": round(avg_recall, 4),
        "hit_rate_at_5": round(hit_rate, 4),
        "mrr": round(mrr, 4),
        "results": evaluation_results,
    }

    # Save JSON results
    json_path = evaluation_dir / "evaluation_results.json"

    with open(json_path, "w", encoding="utf-8") as file:
        json.dump(summary, file, indent=4)

    # Save CSV results
    csv_path = evaluation_dir / "evaluation_results.csv"

    with open(csv_path, "w", newline="", encoding="utf-8-sig") as file:

        writer = csv.writer(file)

        writer.writerow([
            "Question No",
            "Question",
            "Expected Document IDs",
            "Retrieved Document IDs",
            "Relevant Found",
            "Recall@5",
            "Hit@5",
            "Reciprocal Rank",
        ])

        for result in evaluation_results:

            writer.writerow([
                result["question_no"],
                result["question"],
                ", ".join(result["expected_document_ids"]),
                ", ".join(result["retrieved_document_ids"]),
                ", ".join(result["relevant_found"]),
                result["recall_at_5"],
                result["hit_at_5"],
                result["reciprocal_rank"],
            ])

    # Print final evaluation summary
    print("\n========== RAG EVALUATION ==========")
    print(f"Questions: {total_questions}")
    print(f"Recall@5: {avg_recall:.4f}")
    print(f"Hit Rate@5: {hit_rate:.4f}")
    print(f"MRR: {mrr:.4f}")

    print("\nResults saved successfully:")
    print(f"JSON: {json_path}")
    print(f"CSV: {csv_path}")


if __name__ == "__main__":
    evaluate_rag()