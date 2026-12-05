using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.VisualBasic;
using System;
using System.ComponentModel;
using System.Diagnostics.CodeAnalysis;
using System.Text.Json.Nodes;

namespace ShareApi
{
    /// <summary>
    /// Handles the creation, update, and reads of saved progress items.
    /// </summary>
    public class ProgressManager{
        public static ProgressManager Instance = new ProgressManager();
        private ReadCache<ReadProgress> Cache = new ReadCache<ReadProgress>();
        private Random randomGen = new Random();

        private ProgressManager(){
        }
    }
}