package com.finance.personalaccounting;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "LedgerBackup")
public class LedgerBackupPlugin extends Plugin {
    private boolean saving;

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences("ledger-backup", 0);
    }

    @PluginMethod
    public void chooseFolder(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (saving) {
                call.reject("A backup picker is already open");
                return;
            }
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
            saving = true;
            try {
                startActivityForResult(call, intent, "onFolderSelected");
            } catch (RuntimeException error) {
                saving = false;
                call.reject("Could not open the folder picker", error);
            }
        });
    }

    @ActivityCallback
    private void onFolderSelected(PluginCall call, ActivityResult result) {
        saving = false;
        if (call == null) return;
        JSObject response = new JSObject();
        Intent data = result.getData();
        Uri folder = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || folder == null) {
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        try {
            int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            if ((flags & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) throw new SecurityException("Folder is read-only");
            getContext().getContentResolver().takePersistableUriPermission(folder, flags);
            if (!preferences().edit().putString("folder", folder.toString()).remove("lastSaved").commit()) {
                throw new IOException("Could not store folder selection");
            }
        } catch (IOException | RuntimeException error) {
            call.reject("Could not keep folder access", error);
            return;
        }
        response.put("cancelled", false);
        call.resolve(response);
    }

    @PluginMethod
    public void backupStatus(PluginCall call) {
        JSObject response = new JSObject();
        response.put("enabled", preferences().contains("folder"));
        response.put("lastSaved", preferences().getLong("lastSaved", 0));
        call.resolve(response);
    }

    @PluginMethod
    public synchronized void disableAutoBackup(PluginCall call) {
        if (preferences().edit().remove("folder").remove("lastSaved").commit()) call.resolve();
        else call.reject("Could not disable automatic backup");
    }

    @PluginMethod
    public synchronized void writeAutomaticBackup(PluginCall call) {
        String folder = preferences().getString("folder", null);
        String text = call.getString("text");
        if (folder == null || text == null) {
            call.reject("Backup folder or data missing");
            return;
        }
        android.content.ContentResolver resolver = getContext().getContentResolver();
        Uri document = null;
        try {
            Uri tree = Uri.parse(folder);
            Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
            String timestamp = new java.text.SimpleDateFormat("yyyyMMdd-HHmmss-SSS", java.util.Locale.ROOT)
                .format(new java.util.Date());
            document = DocumentsContract.createDocument(resolver, parent, "application/json", "NightLedger-" + timestamp + ".json");
            if (document == null) throw new IOException("Could not create backup file");
            try (OutputStream output = resolver.openOutputStream(document, "w")) {
                if (output == null) throw new IOException("No output stream");
                output.write(text.getBytes(StandardCharsets.UTF_8));
            }
        } catch (IOException | RuntimeException error) {
            if (document != null) {
                try { DocumentsContract.deleteDocument(resolver, document); }
                catch (IOException | RuntimeException ignored) { }
            }
            call.reject("Could not save automatic backup", error);
            return;
        }
        long saved = System.currentTimeMillis();
        preferences().edit().putLong("lastSaved", saved).apply();
        JSObject response = new JSObject();
        response.put("lastSaved", saved);
        call.resolve(response);
    }

    @PluginMethod
    public void save(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (saving) {
                call.reject("A backup is already in progress");
                return;
            }
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("text/csv".equals(call.getString("mime")) ? "text/csv" : "application/json");
            intent.putExtra(Intent.EXTRA_TITLE, call.getString("filename", "ledger.json"));
            saving = true;
            try {
                startActivityForResult(call, intent, "onDocumentSelected");
            } catch (RuntimeException error) {
                saving = false;
                call.reject("Could not open the document picker", error);
            }
        });
    }

    @ActivityCallback
    private void onDocumentSelected(PluginCall call, ActivityResult result) {
        saving = false;
        if (call == null) return;

        JSObject response = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK) {
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }

        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        String text = call.getString("text");
        if (destination == null || text == null) {
            call.reject("Backup destination or contents are missing");
            return;
        }

        try (OutputStream output = getContext().getContentResolver().openOutputStream(destination, "wt")) {
            if (output == null) throw new IOException("No output stream");
            output.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException | SecurityException error) {
            call.reject("Could not write the backup", error);
            return;
        }
        response.put("cancelled", false);
        call.resolve(response);
    }
}
