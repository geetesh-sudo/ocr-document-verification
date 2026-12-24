import re
from typing import Any
from rapidfuzz import fuzz

FIELD_ALIASES = {
    "name": "name",
    "full_name": "name",
    "student_name": "name",
    "candidate_name": "name",
    "applicant_name": "name",
    "dob": "date",
    "date_of_birth": "date",
    "date": "date",
    "age": "age",
    "email": "email",
    "email_address": "email",
    "phone": "phone_number",
    "phone_number": "phone_number",
    "mobile": "phone_number",
    "mobile_number": "phone_number",
}


def canonical_key(raw_key: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", str(raw_key).strip().lower()).strip("_")
    return FIELD_ALIASES.get(cleaned, cleaned)


def _extract_present_fields(
    extracted: dict[str, Any] | None,
    normalized: dict[str, Any] | None,
    meta: dict[str, Any] | None,
) -> dict[str, dict[str, Any]]:
    """Collects only attributes actually present in a document."""
    present: dict[str, dict[str, Any]] = {}
    extracted = extracted or {}
    normalized = normalized or {}
    meta = meta or {}

    for raw_k in set(extracted.keys()) | set(normalized.keys()):
        c_key = canonical_key(raw_k)
        ext_item = extracted.get(raw_k)
        norm_val = normalized.get(raw_k)
        meta_item = meta.get(raw_k) if isinstance(meta.get(raw_k), dict) else {}

        if isinstance(ext_item, dict):
            raw_val = ext_item.get("raw_value")
            label = ext_item.get("source_label") or raw_k
            low_conf = bool(ext_item.get("low_confidence", False))
        else:
            raw_val = ext_item
            label = raw_k
            low_conf = False

        if raw_val is None and meta_item.get("original") is not None:
            raw_val = meta_item.get("original")

        comp_val = norm_val if norm_val is not None else raw_val
        if comp_val is None or str(comp_val).strip() == "":
            continue

        present[c_key] = {
            "field_name": raw_k,
            "label": str(label),
            "raw_value": str(raw_val if raw_val is not None else comp_val).strip(),
            "normalized_value": str(comp_val).strip(),
            "low_confidence": low_conf,
        }

    return present


def compare_documents(
    schema: dict[str, Any] | None = None,
    doc_a_extracted: dict[str, Any] | None = None,
    doc_b_extracted: dict[str, Any] | None = None,
    doc_a_normalized: dict[str, Any] | None = None,
    doc_b_normalized: dict[str, Any] | None = None,
    doc_a_meta: dict[str, Any] | None = None,
    doc_b_meta: dict[str, Any] | None = None,
    doc_a_validation: dict[str, Any] | None = None,
    doc_b_validation: dict[str, Any] | None = None,
    fuzzy_threshold: float = 85.0,
    **kwargs: Any,
) -> dict[str, Any]:
    """
    Compares Document A and Document B strictly on attributes present in BOTH documents.
    Single-document attributes remain untouched in skipped_rows.
    """
    schema_fields_map: dict[str, dict[str, Any]] = {}
    if isinstance(schema, dict):
        for f in schema.get("fields", []):
            if isinstance(f, dict) and f.get("name"):
                schema_fields_map[canonical_key(f["name"])] = f

    present_a = _extract_present_fields(doc_a_extracted, doc_a_normalized, doc_a_meta)
    present_b = _extract_present_fields(doc_b_extracted, doc_b_normalized, doc_b_meta)

    keys_a = set(present_a.keys())
    keys_b = set(present_b.keys())

    common_keys = sorted(keys_a & keys_b)
    unique_a_keys = sorted(keys_a - keys_b)
    unique_b_keys = sorted(keys_b - keys_a)

    rows: list[dict[str, Any]] = []
    matched_count = 0
    mismatch_count = 0
    review_count = 0

    for c_key in common_keys:
        item_a = present_a[c_key]
        item_b = present_b[c_key]
        schema_def = schema_fields_map.get(c_key, {})

        val_a = item_a["normalized_value"]
        val_b = item_b["normalized_value"]

        exact = val_a.lower() == val_b.lower()
        similarity = 100.0 if exact else round(fuzz.ratio(val_a.lower(), val_b.lower()), 2)

        if exact:
            row_status = "MATCH"
            matched_count += 1
        elif similarity >= fuzzy_threshold:
            row_status = "REVIEW_REQUIRED"
            review_count += 1
        else:
            row_status = "MISMATCH"
            mismatch_count += 1

        if item_a["low_confidence"] or item_b["low_confidence"]:
            if row_status == "MATCH":
                row_status = "REVIEW_REQUIRED"
                matched_count -= 1
                review_count += 1

        rows.append(
            {
                "field_name": item_a["field_name"],
                "label": schema_def.get("label") or item_a["label"],
                "doc_a_value": item_a["raw_value"],
                "doc_b_value": item_b["raw_value"],
                "doc_a_normalized": val_a,
                "doc_b_normalized": val_b,
                "similarity": similarity,
                "similarity_score": similarity,
                "status": row_status,
                "is_match": row_status == "MATCH",
                "compared": True,
                "notes": (
                    "Exact match on shared attribute"
                    if row_status == "MATCH"
                    else f"Shared attribute differs ({similarity}% similarity)"
                ),
            }
        )

    skipped_rows: list[dict[str, Any]] = []
    for c_key in unique_a_keys:
        item_a = present_a[c_key]
        skipped_rows.append(
            {
                "field_name": item_a["field_name"],
                "label": item_a["label"],
                "doc_a_value": item_a["raw_value"],
                "doc_b_value": None,
                "similarity": None,
                "status": "SKIPPED_ONLY_IN_A",
                "compared": False,
                "notes": "Present only in Document A — untouched",
            }
        )
    for c_key in unique_b_keys:
        item_b = present_b[c_key]
        skipped_rows.append(
            {
                "field_name": item_b["field_name"],
                "label": item_b["label"],
                "doc_a_value": None,
                "doc_b_value": item_b["raw_value"],
                "similarity": None,
                "status": "SKIPPED_ONLY_IN_B",
                "compared": False,
                "notes": "Present only in Document B — untouched",
            }
        )

    total_compared = len(rows)
    match_percentage = (
        round(sum(r["similarity"] for r in rows) / total_compared, 2)
        if total_compared > 0
        else None
    )

    if total_compared == 0:
        overall_status = "NO COMMON FIELDS"
    elif mismatch_count > 0:
        overall_status = "DISCREPANCIES FOUND"
    elif review_count > 0:
        overall_status = "MANUAL REVIEW REQUIRED"
    else:
        overall_status = "VERIFIED"

    summary = {
        "overall_status": overall_status,
        "match_percentage": match_percentage,
        "total_fields": total_compared,
        "matched_fields": matched_count,
        "mismatched_fields": mismatch_count,
        "review_required_fields": review_count,
        "skipped_unique_fields": len(skipped_rows),
        "common_fields": common_keys,
    }

    return {
        "summary": summary,
        "rows": rows,
        "skipped_rows": skipped_rows,
        "common_fields": common_keys,
    }