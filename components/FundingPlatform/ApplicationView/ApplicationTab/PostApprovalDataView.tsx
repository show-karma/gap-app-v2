"use client";

import type { FC, JSX } from "react";
import { useMemo } from "react";
import { KarmaProjectLink } from "@/components/FundingPlatform/shared/KarmaProjectLink";
import { MarkdownPreview } from "@/components/Utilities/MarkdownPreview";
import type { IFundingApplication, ProgramWithFormSchema } from "@/types/funding-platform";
import { createFieldTypeMap } from "@/utilities/form-schema-helpers";
import { formatDate } from "@/utilities/formatDate";
import { PROJECT_UID_REGEX } from "@/utilities/validation";

export interface PostApprovalDataViewProps {
  application: IFundingApplication;
  program?: ProgramWithFormSchema;
}

// postApprovalData is Record<string, any> — a malformed saved answer can leave
// a nested field (e.g. an item title) as a non-string, and rendering an object
// as a React child throws the page-level error boundary ("object with keys {}").
const fieldText = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

export const PostApprovalDataView: FC<PostApprovalDataViewProps> = ({ application, program }) => {
  // Resolve post-approval form schema from program object
  const postApprovalFormSchema =
    (program as any)?.applicationConfig?.postApprovalFormSchema || program?.postApprovalFormSchema;

  // Create field labels mapping from post-approval schema
  const fieldLabels: Record<string, string> = {};
  if (postApprovalFormSchema?.fields) {
    postApprovalFormSchema.fields.forEach((field: any) => {
      if (field.id && field.label) {
        fieldLabels[field.id] = field.label;
      }
    });
  }

  // Create field type mapping from post-approval schema
  const fieldTypeMap = useMemo(
    () => createFieldTypeMap(postApprovalFormSchema),
    [postApprovalFormSchema]
  );

  const renderFieldValue = (value: any, fieldKey?: string): JSX.Element => {
    if (Array.isArray(value)) {
      // Check if it's an array of objects with title (like milestones)
      const isObjectArray = value.length > 0 && typeof value[0] === "object" && "title" in value[0];

      if (isObjectArray) {
        return (
          <div className="space-y-3">
            {value.map((item: any, index) => (
              <div
                key={index}
                className="bg-gray-50 dark:bg-zinc-700/50 rounded-lg p-4 border border-gray-200 dark:border-gray-600"
              >
                <div className="space-y-2">
                  <div className="flex justify-between items-start gap-4">
                    <h5 className="font-medium text-gray-900 dark:text-gray-100">
                      {fieldText(item.title)}
                    </h5>
                    {item.dueDate && (
                      <span className="text-xs bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 px-2 py-1 rounded flex-shrink-0">
                        Due: {formatDate(fieldText(item.dueDate))}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <div className="text-sm text-gray-600 dark:text-gray-400 prose prose-sm dark:prose-invert max-w-none">
                      <MarkdownPreview source={fieldText(item.description)} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      }

      // Regular array - render as tags
      return (
        <div className="flex flex-wrap gap-2">
          {value.map((item, index) => (
            <span
              key={index}
              className="inline-block bg-gray-100 dark:bg-zinc-700 text-gray-800 dark:text-gray-200 px-3 py-1 rounded-full text-sm"
            >
              {String(item)}
            </span>
          ))}
        </div>
      );
    }

    if (typeof value === "boolean") {
      return (
        <span
          className={
            value ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"
          }
        >
          {value ? "Yes" : "No"}
        </span>
      );
    }

    if (typeof value === "object" && value !== null) {
      return (
        <pre className="bg-gray-50 dark:bg-zinc-700/50 p-3 rounded-lg text-sm overflow-x-auto border border-gray-200 dark:border-gray-600">
          {JSON.stringify(value, null, 2)}
        </pre>
      );
    }

    // Handle Karma profile link fields (use field type from schema)
    const fieldType = fieldKey ? fieldTypeMap[fieldKey] : undefined;
    if (
      fieldType === "karma_profile_link" &&
      typeof value === "string" &&
      PROJECT_UID_REGEX.test(value)
    ) {
      return <KarmaProjectLink uid={value} />;
    }

    // Default: render as markdown
    return (
      <div className="prose prose-sm dark:prose-invert max-w-none">
        <MarkdownPreview source={String(value)} />
      </div>
    );
  };

  const dataToRender = application.postApprovalData;

  if (!dataToRender || Object.keys(dataToRender).length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 dark:text-gray-400">No post-approval data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Post-approval data fields */}
      {Object.entries(dataToRender).map(([key, value]) => (
        <div
          key={key}
          className="border-b border-gray-100 dark:border-gray-700 pb-5 last:border-b-0"
        >
          <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
            {fieldLabels[key] || key.replace(/_/g, " ")}
          </dt>
          <dd className="text-base text-gray-900 dark:text-gray-100">
            {renderFieldValue(value, key)}
          </dd>
        </div>
      ))}
    </div>
  );
};

export default PostApprovalDataView;
