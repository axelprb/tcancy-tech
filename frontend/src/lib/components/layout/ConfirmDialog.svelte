<!-- Answers confirmAction(): a destructive step asks here before it runs. -->
<script lang="ts">
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.js";
  import { answer, confirmState } from "../../state/confirm.svelte.ts";

  // Keeps the text while the dialog animates out after the request is cleared.
  let shown = $state({ title: "", description: "", action: "" });
  $effect(() => {
    if (confirmState.request) shown = confirmState.request;
  });
</script>

<AlertDialog.Root open={!!confirmState.request} onOpenChange={(open) => !open && answer(false)}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>{shown.title}</AlertDialog.Title>
      <AlertDialog.Description>{shown.description}</AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action variant="destructive" onclick={() => answer(true)}>{shown.action}</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
